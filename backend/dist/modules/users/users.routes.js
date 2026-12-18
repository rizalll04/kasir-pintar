"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const database_1 = require("../../config/database");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const error_middleware_1 = require("../../middlewares/error.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)('admin'));
const createUserSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2, 'Nama minimal 2 karakter'),
    username: zod_1.z
        .string()
        .trim()
        .min(3, 'Username minimal 3 karakter')
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip'),
    password: zod_1.z.string().min(6, 'Password minimal 6 karakter'),
    role: zod_1.z.enum(['admin', 'kasir']),
});
const updateUserSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).optional(),
    password: zod_1.z.string().min(6).optional(),
    role: zod_1.z.enum(['admin', 'kasir']).optional(),
    is_active: zod_1.z.boolean().optional(),
});
router.get('/', async (_req, res, next) => {
    try {
        const users = await database_1.db.query('SELECT id, name, username, role, is_active, created_at FROM users ORDER BY id ASC');
        res.json({ success: true, data: users });
    }
    catch (err) {
        next(err);
    }
});
router.post('/', (0, validate_middleware_1.validateBody)(createUserSchema), async (req, res, next) => {
    try {
        const { name, username, password, role } = req.body;
        const hash = await bcryptjs_1.default.hash(password, 10);
        const created = await database_1.db.queryOne(`INSERT INTO users (name, username, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 1)
       RETURNING id, name, username, role, is_active, created_at`, [name, username.toLowerCase(), hash, role]);
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
});
router.put('/:id', (0, validate_middleware_1.validateBody)(updateUserSchema), async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const existing = await database_1.db.queryOne('SELECT id, name, role, is_active FROM users WHERE id = $1', [id]);
        if (!existing)
            throw new error_middleware_1.AppError('Pengguna tidak ditemukan', 404);
        const body = req.body;
        if (id === req.user.id && body.is_active === false) {
            throw new error_middleware_1.AppError('Tidak dapat menonaktifkan akun sendiri.', 400);
        }
        const name = body.name ?? existing.name;
        const role = body.role ?? existing.role;
        const isActive = body.is_active === undefined ? existing.is_active : body.is_active ? 1 : 0;
        if (body.password) {
            const hash = await bcryptjs_1.default.hash(body.password, 10);
            await database_1.db.execute(`UPDATE users SET name = $1, role = $2, is_active = $3, password_hash = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5`, [name, role, isActive, hash, id]);
        }
        else {
            await database_1.db.execute(`UPDATE users SET name = $1, role = $2, is_active = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`, [name, role, isActive, id]);
        }
        const updated = await database_1.db.queryOne('SELECT id, name, username, role, is_active, created_at FROM users WHERE id = $1', [id]);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
