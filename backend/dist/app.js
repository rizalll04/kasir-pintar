"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const path_1 = __importDefault(require("path"));
const env_1 = require("./config/env");
const database_1 = require("./config/database");
const error_middleware_1 = require("./middlewares/error.middleware");
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const users_routes_1 = __importDefault(require("./modules/users/users.routes"));
const settings_routes_1 = __importDefault(require("./modules/settings/settings.routes"));
const categories_routes_1 = __importDefault(require("./modules/categories/categories.routes"));
const products_routes_1 = __importDefault(require("./modules/products/products.routes"));
const inventory_routes_1 = __importDefault(require("./modules/inventory/inventory.routes"));
const transactions_routes_1 = __importDefault(require("./modules/transactions/transactions.routes"));
const held_carts_routes_1 = __importDefault(require("./modules/held-carts/held-carts.routes"));
const shifts_routes_1 = __importDefault(require("./modules/shifts/shifts.routes"));
const reports_routes_1 = __importDefault(require("./modules/reports/reports.routes"));
const app = (0, express_1.default)();
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use((0, cors_1.default)({
    origin: env_1.env.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
}));
app.use(express_1.default.json({ limit: '5mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Static folder for product images
app.use('/uploads', express_1.default.static(path_1.default.resolve(__dirname, '../uploads')));
app.get('/api/health', (_req, res) => {
    res.json({
        success: true,
        status: 'ok',
        database: database_1.dbMode,
        timestamp: new Date().toISOString(),
    });
});
// Routes Tahap 2
app.use('/api/auth', auth_routes_1.default);
app.use('/api/users', users_routes_1.default);
app.use('/api/settings', settings_routes_1.default);
app.use('/api/categories', categories_routes_1.default);
app.use('/api/products', products_routes_1.default);
app.use('/api/inventory', inventory_routes_1.default);
app.use('/api/transactions', transactions_routes_1.default);
app.use('/api/held-carts', held_carts_routes_1.default);
app.use('/api/shifts', shifts_routes_1.default);
app.use('/api/reports', reports_routes_1.default);
app.use(error_middleware_1.errorHandler);
exports.default = app;
