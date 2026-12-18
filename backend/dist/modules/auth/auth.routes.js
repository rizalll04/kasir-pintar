"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const database_1 = require("../../config/database");
const env_1 = require("../../config/env");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const error_middleware_1 = require("../../middlewares/error.middleware");
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    username: zod_1.z.string().trim().min(1, 'Username wajib diisi'),
    password: zod_1.z.string().min(1, 'Password wajib diisi'),
});
router.post('/login', (0, validate_middleware_1.validateBody)(loginSchema), async (req, res, next) => {
    try {
        const { username, password } = req.body;
        const user = await database_1.db.queryOne('SELECT id, name, username, password_hash, role, is_active FROM users WHERE username = $1', [
            username.toLowerCase(),
        ]);
        if (!user || Number(user.is_active) !== 1) {
            throw new error_middleware_1.AppError('Username atau password salah, atau akun tidak aktif.', 401);
        }
        const valid = await bcryptjs_1.default.compare(password, user.password_hash);
        if (!valid) {
            throw new error_middleware_1.AppError('Username atau password salah.', 401);
        }
        const payload = {
            id: Number(user.id),
            username: user.username,
            name: user.name,
            role: user.role,
        };
        const token = jsonwebtoken_1.default.sign(payload, env_1.env.jwtSecret, {
            expiresIn: env_1.env.jwtExpiresIn,
        });
        res.json({
            success: true,
            data: {
                token,
                user: payload,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/me', auth_middleware_1.authenticate, async (req, res, next) => {
    try {
        const user = await database_1.db.queryOne('SELECT id, name, username, role, is_active FROM users WHERE id = $1', [req.user.id]);
        if (!user || Number(user.is_active) !== 1) {
            throw new error_middleware_1.AppError('Akun tidak ditemukan atau dinonaktifkan.', 401);
        }
        res.json({
            success: true,
            data: {
                id: Number(user.id),
                name: user.name,
                username: user.username,
                role: user.role,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
