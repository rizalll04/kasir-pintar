"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const env_1 = require("./config/env");
const database_1 = require("./config/database");
const seed_1 = require("./database/seed");
async function start() {
    try {
        await (0, seed_1.runSeed)();
        app_1.default.listen(env_1.env.port, () => {
            console.log(`[Server] KasirPro POS API berjalan di http://localhost:${env_1.env.port}`);
            console.log(`[Server] Mode Database: ${database_1.dbMode}`);
        });
    }
    catch (err) {
        console.error('[Server] Gagal memulai server:', err);
        process.exit(1);
    }
}
start();
