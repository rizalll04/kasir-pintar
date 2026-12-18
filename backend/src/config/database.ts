import fs from 'fs';
import path from 'path';
import { Pool, PoolClient } from 'pg';
import { env } from './env';

export interface DbClient {
  isPostgres: boolean;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

export interface Database extends DbClient {
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  execRaw(sql: string): Promise<void>;
  close(): Promise<void>;
}

const isPostgresUrl =
  env.databaseUrl.startsWith('postgres://') || env.databaseUrl.startsWith('postgresql://');

// Convert PostgreSQL $1, $2 placeholders to SQLite ? placeholders
function convertPgToSqlite(sql: string, params: unknown[] = []): { sql: string; params: unknown[] } {
  const orderedParams: unknown[] = [];
  const convertedSql = sql.replace(/\$(\d+)/g, (_, numStr: string) => {
    const idx = Number(numStr) - 1;
    orderedParams.push(params[idx] === undefined ? null : params[idx]);
    return '?';
  });
  return { sql: convertedSql, params: orderedParams };
}

function normalizeSqliteParams(params: unknown[]): (string | number | null | Uint8Array)[] {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString();
    return p as string | number | Uint8Array;
  });
}

function createPostgresDb(): Database {
  const needsSsl =
    env.databaseUrl.includes('sslmode=require') ||
    env.databaseUrl.includes('supabase.co') ||
    env.databaseUrl.includes('neon.tech') ||
    env.databaseUrl.includes('railway.app') ||
    env.databaseUrl.includes('render.com');

  const pool = new Pool({
    connectionString: env.databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });

  const wrapClient = (client: Pool | PoolClient): DbClient => ({
    isPostgres: true,
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await client.query(sql, params);
      return res.rows as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const res = await client.query(sql, params);
      return (res.rows[0] as T) ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const res = await client.query(sql, params);
      return { rowCount: res.rowCount ?? 0 };
    },
  });

  const base = wrapClient(pool);

  return {
    ...base,
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrapClient(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async execRaw(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

function createSqliteDb(): Database {
  // Node.js 22.5+ / 24 built-in SQLite (zero native compilation required)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (filename: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...params: unknown[]): Record<string, unknown>[];
        get(...params: unknown[]): Record<string, unknown> | undefined;
        run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
      };
      close(): void;
    };
  };

  const dataDir = path.resolve(__dirname, '../../data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'kasir.db');
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');
  sqlite.exec('PRAGMA foreign_keys = ON;');

  const client: DbClient = {
    isPostgres: false,
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const { sql: s, params: p } = convertPgToSqlite(sql, params);
      const stmt = sqlite.prepare(s);
      return stmt.all(...normalizeSqliteParams(p)) as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const { sql: s, params: p } = convertPgToSqlite(sql, params);
      const stmt = sqlite.prepare(s);
      const row = stmt.get(...normalizeSqliteParams(p));
      return (row as T) ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const { sql: s, params: p } = convertPgToSqlite(sql, params);
      const stmt = sqlite.prepare(s);
      const res = stmt.run(...normalizeSqliteParams(p));
      return { rowCount: Number(res.changes ?? 0) };
    },
  };

  return {
    ...client,
    async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(client);
        sqlite.exec('COMMIT');
        return result;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    async execRaw(sql: string): Promise<void> {
      sqlite.exec(sql);
    },
    async close(): Promise<void> {
      sqlite.close();
    },
  };
}

export const db: Database = isPostgresUrl ? createPostgresDb() : createSqliteDb();

export const dbMode = isPostgresUrl ? 'PostgreSQL (Online/Cloud)' : 'SQLite (Lokal Fallback)';
