import app from './app';
import { env } from './config/env';
import { dbMode } from './config/database';
import { runSeed } from './database/seed';

async function start() {
  try {
    await runSeed();
    app.listen(env.port, () => {
      console.log(`[Server] KasirPro POS API berjalan di http://localhost:${env.port}`);
      console.log(`[Server] Mode Database: ${dbMode}`);
    });
  } catch (err) {
    console.error('[Server] Gagal memulai server:', err);
    process.exit(1);
  }
}

start();
