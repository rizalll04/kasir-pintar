"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const database_1 = require("../../config/database");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const error_middleware_1 = require("../../middlewares/error.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
const adjustmentSchema = zod_1.z.object({
    product_id: zod_1.z.number().int().positive(),
    type: zod_1.z.enum(['in', 'out', 'adjustment']),
    qty: zod_1.z.number().min(0, 'Jumlah harus >= 0'),
    notes: zod_1.z.string().trim().max(255).optional(),
});
// Low Stock Alert list
router.get('/low-stock', async (_req, res, next) => {
    try {
        const items = await database_1.db.query(`SELECT p.id, p.sku, p.barcode, p.name, p.stock, p.min_stock, p.unit, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = 1 AND p.stock <= p.min_stock
       ORDER BY (p.stock - p.min_stock) ASC, p.name ASC`);
        res.json({ success: true, data: items });
    }
    catch (err) {
        next(err);
    }
});
// Stock movement history
router.get('/movements', (0, auth_middleware_1.authorize)('admin'), async (req, res, next) => {
    try {
        const productId = req.query.product_id ? Number(req.query.product_id) : null;
        const type = req.query.type ? String(req.query.type) : null;
        const limit = Math.min(Number(req.query.limit || 100), 500);
        const conditions = [];
        const params = [];
        let idx = 1;
        if (productId) {
            conditions.push(`sm.product_id = $${idx++}`);
            params.push(productId);
        }
        if (type) {
            conditions.push(`sm.type = $${idx++}`);
            params.push(type);
        }
        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        params.push(limit);
        const rows = await database_1.db.query(`SELECT sm.*, p.name as product_name, p.sku, p.unit, u.name as user_name
       FROM stock_movements sm
       JOIN products p ON p.id = sm.product_id
       JOIN users u ON u.id = sm.user_id
       ${where}
       ORDER BY sm.created_at DESC, sm.id DESC
       LIMIT $${idx}`, params);
        res.json({ success: true, data: rows });
    }
    catch (err) {
        next(err);
    }
});
// Stock In / Stock Out / Stock Opname Adjustment
router.post('/adjust', (0, auth_middleware_1.authorize)('admin'), (0, validate_middleware_1.validateBody)(adjustmentSchema), async (req, res, next) => {
    try {
        const { product_id, type, qty, notes } = req.body;
        const result = await database_1.db.transaction(async (tx) => {
            const product = await tx.queryOne('SELECT id, name, stock FROM products WHERE id = $1', [product_id]);
            if (!product)
                throw new error_middleware_1.AppError('Produk tidak ditemukan', 404);
            const stockBefore = Number(product.stock);
            let stockAfter = stockBefore;
            let qtyChange = 0;
            if (type === 'in') {
                if (qty <= 0)
                    throw new error_middleware_1.AppError('Jumlah stok masuk harus lebih dari 0', 400);
                qtyChange = qty;
                stockAfter = stockBefore + qty;
            }
            else if (type === 'out') {
                if (qty <= 0)
                    throw new error_middleware_1.AppError('Jumlah stok keluar harus lebih dari 0', 400);
                if (stockBefore < qty) {
                    throw new error_middleware_1.AppError(`Stok ${product.name} tidak mencukupi (tersedia: ${stockBefore}).`, 400);
                }
                qtyChange = -qty;
                stockAfter = stockBefore - qty;
            }
            else {
                // Stock opname: qty adalah stok fisik aktual
                stockAfter = qty;
                qtyChange = stockAfter - stockBefore;
            }
            await tx.execute('UPDATE products SET stock = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [stockAfter, product_id]);
            const movement = await tx.queryOne(`INSERT INTO stock_movements (product_id, user_id, type, qty_change, stock_before, stock_after, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`, [product_id, req.user.id, type, qtyChange, stockBefore, stockAfter, notes || null]);
            return { movement, stock_before: stockBefore, stock_after: stockAfter };
        });
        res.status(201).json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
