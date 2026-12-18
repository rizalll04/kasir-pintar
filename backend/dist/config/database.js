"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.dbMode = exports.db = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const pg_1 = require("pg");
const env_1 = require("./env");
const isPostgresUrl = env_1.env.databaseUrl.startsWith('postgres://') || env_1.env.databaseUrl.startsWith('postgresql://');
// Convert PostgreSQL $1, $2 placeholders to SQLite ? placeholders
function convertPgToSqlite(sql, params = []) {
    const orderedParams = [];
    const convertedSql = sql.replace(/\$(\d+)/g, (_, numStr) => {
        const idx = Number(numStr) - 1;
        orderedParams.push(params[idx] === undefined ? null : params[idx]);
        return '?';
    });
    return { sql: convertedSql, params: orderedParams };
}
function normalizeSqliteParams(params) {
    return params.map((p) => {
        if (p === undefined || p === null)
            return null;
        if (typeof p === 'boolean')
            return p ? 1 : 0;
        if (p instanceof Date)
            return p.toISOString();
        return p;
    });
}
function createPostgresDb() {
    const needsSsl = env_1.env.databaseUrl.includes('sslmode=require') ||
        env_1.env.databaseUrl.includes('supabase.co') ||
        env_1.env.databaseUrl.includes('neon.tech') ||
        env_1.env.databaseUrl.includes('railway.app') ||
        env_1.env.databaseUrl.includes('render.com');
    const pool = new pg_1.Pool({
        connectionString: env_1.env.databaseUrl,
        ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    const wrapClient = (client) => ({
        isPostgres: true,
        async query(sql, params = []) {
            const res = await client.query(sql, params);
            return res.rows;
        },
        async queryOne(sql, params = []) {
            const res = await client.query(sql, params);
            return res.rows[0] ?? null;
        },
        async execute(sql, params = []) {
            const res = await client.query(sql, params);
            return { rowCount: res.rowCount ?? 0 };
        },
    });
    const base = wrapClient(pool);
    return {
        ...base,
        async transaction(fn) {
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const result = await fn(wrapClient(client));
                await client.query('COMMIT');
                return result;
            }
            catch (err) {
                await client.query('ROLLBACK');
                throw err;
            }
            finally {
                client.release();
            }
        },
        async execRaw(sql) {
            await pool.query(sql);
        },
        async close() {
            await pool.end();
        },
    };
}
function createSqliteDb() {
    // Node.js 22.5+ / 24 built-in SQLite (zero native compilation required)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DatabaseSync } = require('node:sqlite');
    const dataDir = path_1.default.resolve(__dirname, '../../data');
    if (!fs_1.default.existsSync(dataDir)) {
        fs_1.default.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = path_1.default.join(dataDir, 'kasir.db');
    const sqlite = new DatabaseSync(dbPath);
    sqlite.exec('PRAGMA journal_mode = WAL;');
    sqlite.exec('PRAGMA foreign_keys = ON;');
    const client = {
        isPostgres: false,
        async query(sql, params = []) {
            const { sql: s, params: p } = convertPgToSqlite(sql, params);
            const stmt = sqlite.prepare(s);
            return stmt.all(...normalizeSqliteParams(p));
        },
        async queryOne(sql, params = []) {
            const { sql: s, params: p } = convertPgToSqlite(sql, params);
            const stmt = sqlite.prepare(s);
            const row = stmt.get(...normalizeSqliteParams(p));
            return row ?? null;
        },
        async execute(sql, params = []) {
            const { sql: s, params: p } = convertPgToSqlite(sql, params);
            const stmt = sqlite.prepare(s);
            const res = stmt.run(...normalizeSqliteParams(p));
            return { rowCount: Number(res.changes ?? 0) };
        },
    };
    return {
        ...client,
        async transaction(fn) {
            sqlite.exec('BEGIN IMMEDIATE');
            try {
                const result = await fn(client);
                sqlite.exec('COMMIT');
                return result;
            }
            catch (err) {
                sqlite.exec('ROLLBACK');
                throw err;
            }
        },
        async execRaw(sql) {
            sqlite.exec(sql);
        },
        async close() {
            sqlite.close();
        },
    };
}
exports.db = isPostgresUrl ? createPostgresDb() : createSqliteDb();
exports.dbMode = isPostgresUrl ? 'PostgreSQL (Online/Cloud)' : 'SQLite (Lokal Fallback)';
