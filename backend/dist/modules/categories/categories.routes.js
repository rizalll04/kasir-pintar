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
const categorySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(1, 'Nama kategori wajib diisi').max(80),
    description: zod_1.z.string().trim().max(255).optional().nullable(),
});
router.get('/', async (_req, res, next) => {
    try {
        const categories = await database_1.db.query(`SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       GROUP BY c.id
       ORDER BY c.name ASC`);
        res.json({ success: true, data: categories });
    }
    catch (err) {
        next(err);
    }
});
router.post('/', (0, auth_middleware_1.authorize)('admin'), (0, validate_middleware_1.validateBody)(categorySchema), async (req, res, next) => {
    try {
        const { name, description } = req.body;
        const created = await database_1.db.queryOne('INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING *', [name, description || null]);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/:id', (0, auth_middleware_1.authorize)('admin'), (0, validate_middleware_1.validateBody)(categorySchema), async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { name, description } = req.body;
        const updated = await database_1.db.queryOne('UPDATE categories SET name = $1, description = $2 WHERE id = $3 RETURNING *', [name, description || null, id]);
        if (!updated)
            throw new error_middleware_1.AppError('Kategori tidak ditemukan', 404);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
router.delete('/:id', (0, auth_middleware_1.authorize)('admin'), async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const { rowCount } = await database_1.db.execute('DELETE FROM categories WHERE id = $1', [id]);
        if (rowCount === 0)
            throw new error_middleware_1.AppError('Kategori tidak ditemukan', 404);
        res.json({ success: true, message: 'Kategori berhasil dihapus' });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
