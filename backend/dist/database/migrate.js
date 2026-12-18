"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runMigrations = runMigrations;
const database_1 = require("../config/database");
async function runMigrations() {
    const pk = database_1.db.isPostgres ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    const dt = database_1.db.isPostgres ? 'TIMESTAMP' : 'DATETIME';
    const num = database_1.db.isPostgres ? 'DOUBLE PRECISION' : 'REAL';
    const ddl = `
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      store_name TEXT NOT NULL DEFAULT 'KasirPro Mart',
      address TEXT NOT NULL DEFAULT 'Jl. Raya Utama No. 10, Jakarta',
      phone TEXT NOT NULL DEFAULT '0812-3456-7890',
      receipt_footer TEXT NOT NULL DEFAULT 'Terima kasih telah berbelanja! Barang yang sudah dibeli tidak dapat dikembalikan.',
      default_tax_enabled INTEGER NOT NULL DEFAULT 0 CHECK (default_tax_enabled IN (0, 1)),
      default_tax_rate ${num} NOT NULL DEFAULT 11 CHECK (default_tax_rate >= 0 AND default_tax_rate <= 100),
      paper_size TEXT NOT NULL DEFAULT '58mm' CHECK (paper_size IN ('58mm', '80mm')),
      updated_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id ${pk},
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'kasir')),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id ${pk},
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id ${pk},
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT UNIQUE,
      name TEXT NOT NULL,
      cost_price ${num} NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
      sell_price ${num} NOT NULL CHECK (sell_price >= 0),
      stock ${num} NOT NULL DEFAULT 0 CHECK (stock >= 0),
      min_stock ${num} NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
      unit TEXT NOT NULL DEFAULT 'pcs',
      image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id ${pk},
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('in', 'out', 'adjustment', 'sale', 'void')),
      qty_change ${num} NOT NULL,
      stock_before ${num} NOT NULL,
      stock_after ${num} NOT NULL CHECK (stock_after >= 0),
      reference_id TEXT,
      notes TEXT,
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cashier_shifts (
      id ${pk},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      opened_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP,
      closed_at ${dt},
      opening_cash ${num} NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
      total_cash_sales ${num} NOT NULL DEFAULT 0 CHECK (total_cash_sales >= 0),
      total_non_cash_sales ${num} NOT NULL DEFAULT 0 CHECK (total_non_cash_sales >= 0),
      expected_cash ${num} NOT NULL DEFAULT 0,
      actual_cash ${num},
      cash_difference ${num},
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      notes TEXT
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id ${pk},
      invoice_number TEXT NOT NULL UNIQUE,
      shift_id INTEGER REFERENCES cashier_shifts(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      subtotal ${num} NOT NULL CHECK (subtotal >= 0),
      discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
      discount_value ${num} NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
      discount_amount ${num} NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
      tax_enabled INTEGER NOT NULL DEFAULT 0 CHECK (tax_enabled IN (0, 1)),
      tax_rate ${num} NOT NULL DEFAULT 0 CHECK (tax_rate >= 0),
      tax_amount ${num} NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
      grand_total ${num} NOT NULL CHECK (grand_total >= 0),
      total_cost ${num} NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris', 'transfer', 'ewallet', 'card')),
      amount_paid ${num} NOT NULL CHECK (amount_paid >= 0),
      change_amount ${num} NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'void')),
      notes TEXT,
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id ${pk},
      transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      is_custom_item INTEGER NOT NULL DEFAULT 0 CHECK (is_custom_item IN (0, 1)),
      item_name TEXT NOT NULL,
      sku TEXT,
      unit TEXT NOT NULL DEFAULT 'pcs',
      cost_price ${num} NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
      unit_price ${num} NOT NULL CHECK (unit_price >= 0),
      qty ${num} NOT NULL CHECK (qty > 0),
      discount_type TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'fixed', 'percent')),
      discount_value ${num} NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
      discount_amount ${num} NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
      subtotal ${num} NOT NULL CHECK (subtotal >= 0)
    );

    CREATE TABLE IF NOT EXISTS held_carts (
      id ${pk},
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      cart_payload TEXT NOT NULL,
      created_at ${dt} NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
    CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_shifts_user_status ON cashier_shifts(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
    CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_shift ON transactions(shift_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_payment ON transactions(payment_method);
    CREATE INDEX IF NOT EXISTS idx_transaction_items_tx ON transaction_items(transaction_id);
  `;
    await database_1.db.execRaw(ddl);
    console.log(`[DB] Migrasi berhasil dijalankan (${database_1.dbMode})`);
}
if (require.main === module) {
    runMigrations()
        .then(() => database_1.db.close())
        .catch((err) => {
        console.error('[DB] Migrasi gagal:', err);
        process.exit(1);
    });
}
