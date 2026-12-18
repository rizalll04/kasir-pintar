"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSeed = runSeed;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const database_1 = require("../config/database");
const migrate_1 = require("./migrate");
async function runSeed() {
    await (0, migrate_1.runMigrations)();
    // 1. Default Store Settings
    const existingSettings = await database_1.db.queryOne('SELECT id FROM store_settings WHERE id = 1');
    if (!existingSettings) {
        await database_1.db.execute(`INSERT INTO store_settings (id, store_name, address, phone, receipt_footer, default_tax_enabled, default_tax_rate, paper_size)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [
            1,
            'KasirPro Mart',
            'Jl. Merdeka Raya No. 88, Jakarta',
            '0812-3456-7890',
            'Terima kasih telah berbelanja di KasirPro Mart!',
            0,
            11,
            '58mm',
        ]);
    }
    // 2. Default Users (Admin & Kasir)
    const existingAdmin = await database_1.db.queryOne('SELECT id FROM users WHERE username = $1', ['admin']);
    let adminId;
    if (!existingAdmin) {
        const adminHash = await bcryptjs_1.default.hash('admin123', 10);
        const created = await database_1.db.queryOne(`INSERT INTO users (name, username, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 1) RETURNING id`, ['Owner Admin', 'admin', adminHash, 'admin']);
        adminId = created.id;
    }
    else {
        adminId = Number(existingAdmin.id);
    }
    const existingKasir = await database_1.db.queryOne('SELECT id FROM users WHERE username = $1', ['kasir']);
    if (!existingKasir) {
        const kasirHash = await bcryptjs_1.default.hash('kasir123', 10);
        await database_1.db.execute(`INSERT INTO users (name, username, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 1)`, ['Kasir Utama', 'kasir', kasirHash, 'kasir']);
    }
    // 3. Default Categories
    const defaultCategories = [
        { name: 'Minuman', description: 'Air mineral, teh, kopi, dan minuman ringan' },
        { name: 'Makanan Ringan', description: 'Snack, biskuit, dan camilan' },
        { name: 'Sembako', description: 'Beras, minyak goreng, gula, mie instan' },
        { name: 'Kebutuhan Rumah', description: 'Sabun, deterjen, tisu, dll' },
    ];
    const categoryMap = {};
    for (const cat of defaultCategories) {
        const existing = await database_1.db.queryOne('SELECT id FROM categories WHERE name = $1', [cat.name]);
        if (existing) {
            categoryMap[cat.name] = existing.id;
        }
        else {
            const created = await database_1.db.queryOne('INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING id', [cat.name, cat.description]);
            categoryMap[cat.name] = created.id;
        }
    }
    // 4. Sample Products
    const productCountRow = await database_1.db.queryOne('SELECT COUNT(*) as count FROM products');
    if (Number(productCountRow?.count || 0) === 0) {
        const sampleProducts = [
            {
                category: 'Minuman',
                sku: 'MIN-001',
                barcode: '8996001600269',
                name: 'Aqua Air Mineral 600ml',
                cost_price: 2500,
                sell_price: 4000,
                stock: 48,
                min_stock: 10,
                unit: 'pcs',
            },
            {
                category: 'Minuman',
                sku: 'MIN-002',
                barcode: '8992761136031',
                name: 'Teh Pucuk Harum 350ml',
                cost_price: 2800,
                sell_price: 4500,
                stock: 36,
                min_stock: 10,
                unit: 'pcs',
            },
            {
                category: 'Minuman',
                sku: 'MIN-003',
                barcode: '8992745610114',
                name: 'Kopi Good Day Cappuccino 250ml',
                cost_price: 5500,
                sell_price: 7500,
                stock: 20,
                min_stock: 6,
                unit: 'pcs',
            },
            {
                category: 'Makanan Ringan',
                sku: 'SNK-001',
                barcode: '8992775711019',
                name: 'Chitato Sapi Panggang 68g',
                cost_price: 9000,
                sell_price: 12000,
                stock: 15,
                min_stock: 5,
                unit: 'pcs',
            },
            {
                category: 'Makanan Ringan',
                sku: 'SNK-002',
                barcode: '8992760221011',
                name: 'Oreo Original 133g',
                cost_price: 7500,
                sell_price: 10000,
                stock: 4,
                min_stock: 5,
                unit: 'pcs',
            },
            {
                category: 'Sembako',
                sku: 'SMB-001',
                barcode: '8998866200578',
                name: 'Indomie Goreng Original',
                cost_price: 2700,
                sell_price: 3500,
                stock: 80,
                min_stock: 20,
                unit: 'pcs',
            },
            {
                category: 'Sembako',
                sku: 'SMB-002',
                barcode: '8993053131123',
                name: 'Minyak Goreng Bimoli 1L',
                cost_price: 16500,
                sell_price: 19500,
                stock: 18,
                min_stock: 5,
                unit: 'pcs',
            },
            {
                category: 'Sembako',
                sku: 'SMB-003',
                barcode: '8991002101234',
                name: 'Gula Pasir Gulaku 1kg',
                cost_price: 15000,
                sell_price: 17500,
                stock: 3,
                min_stock: 5,
                unit: 'kg',
            },
            {
                category: 'Kebutuhan Rumah',
                sku: 'RMH-001',
                barcode: '8999999036454',
                name: 'Sabun Lifebuoy Total 10 85g',
                cost_price: 3800,
                sell_price: 5500,
                stock: 25,
                min_stock: 6,
                unit: 'pcs',
            },
            {
                category: 'Kebutuhan Rumah',
                sku: 'RMH-002',
                barcode: '8999999501129',
                name: 'Sunlight Jeruk Nipis 650ml',
                cost_price: 12000,
                sell_price: 15000,
                stock: 14,
                min_stock: 4,
                unit: 'pcs',
            },
        ];
        for (const p of sampleProducts) {
            const inserted = await database_1.db.queryOne(`INSERT INTO products (category_id, sku, barcode, name, cost_price, sell_price, stock, min_stock, unit)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`, [
                categoryMap[p.category],
                p.sku,
                p.barcode,
                p.name,
                p.cost_price,
                p.sell_price,
                p.stock,
                p.min_stock,
                p.unit,
            ]);
            if (inserted && p.stock > 0) {
                await database_1.db.execute(`INSERT INTO stock_movements (product_id, user_id, type, qty_change, stock_before, stock_after, notes)
           VALUES ($1, $2, 'in', $3, 0, $4, 'Stok awal seed')`, [inserted.id, adminId, p.stock, p.stock]);
            }
        }
    }
    console.log('[DB] Seed data awal selesai (Admin: admin/admin123, Kasir: kasir/kasir123)');
}
if (require.main === module) {
    runSeed()
        .then(() => database_1.db.close())
        .catch((err) => {
        console.error('[DB] Seed gagal:', err);
        process.exit(1);
    });
}
