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
const holdSchema = zod_1.z.object({
    label: zod_1.z.string().trim().min(1, 'Label antrean wajib diisi').max(100),
    cart_payload: zod_1.z.unknown(),
});
router.get('/', async (req, res, next) => {
    try {
        const rows = await database_1.db.query('SELECT * FROM held_carts WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
        const parsed = rows.map((r) => ({
            ...r,
            cart_payload: JSON.parse(r.cart_payload),
        }));
        res.json({ success: true, data: parsed });
    }
    catch (err) {
        next(err);
    }
});
router.post('/', (0, validate_middleware_1.validateBody)(holdSchema), async (req, res, next) => {
    try {
        const { label, cart_payload } = req.body;
        const created = await database_1.db.queryOne(`INSERT INTO held_carts (user_id, label, cart_payload)
       VALUES ($1, $2, $3) RETURNING *`, [req.user.id, label, JSON.stringify(cart_payload)]);
        res.status(201).json({
            success: true,
            data: {
                ...created,
                cart_payload: JSON.parse(created.cart_payload),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.delete('/:id', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { rowCount } = await database_1.db.execute('DELETE FROM held_carts WHERE id = $1 AND user_id = $2', [id, req.user.id]);
        if (rowCount === 0)
            throw new error_middleware_1.AppError('Data parkir transaksi tidak ditemukan', 404);
        res.json({ success: true, message: 'Parkir transaksi dihapus' });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
