"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
class AppError extends Error {
    statusCode;
    constructor(message, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
    }
}
exports.AppError = AppError;
function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
        return;
    }
    if (err instanceof zod_1.ZodError) {
        const errors = err.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
        }));
        res.status(400).json({
            success: false,
            message: errors[0]?.message || 'Validasi input gagal',
            errors,
        });
        return;
    }
    // Handle unique constraint errors (PostgreSQL 23505 & SQLite UNIQUE constraint)
    const dbErr = err;
    if (dbErr?.code === '23505' ||
        (typeof dbErr?.message === 'string' && dbErr.message.includes('UNIQUE constraint failed'))) {
        res.status(409).json({
            success: false,
            message: 'Data duplikat terdeteksi (username, SKU, atau barcode sudah digunakan).',
        });
        return;
    }
    console.error('[Unhandled Error]', err);
    res.status(500).json({
        success: false,
        message: 'Terjadi kesalahan pada server.',
    });
}
