"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = authenticate;
exports.authorize = authorize;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const error_middleware_1 = require("./error.middleware");
function authenticate(req, _res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        next(new error_middleware_1.AppError('Akses ditolak. Silakan login terlebih dahulu.', 401));
        return;
    }
    const token = authHeader.slice(7).trim();
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.jwtSecret);
        req.user = {
            id: Number(decoded.id),
            username: decoded.username,
            name: decoded.name,
            role: decoded.role,
        };
        next();
    }
    catch {
        next(new error_middleware_1.AppError('Sesi login tidak valid atau telah berakhir.', 401));
    }
}
function authorize(...allowedRoles) {
    return (req, _res, next) => {
        if (!req.user) {
            next(new error_middleware_1.AppError('Autentikasi diperlukan.', 401));
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            next(new error_middleware_1.AppError('Anda tidak memiliki izin untuk mengakses fitur ini.', 403));
            return;
        }
        next();
    };
}
