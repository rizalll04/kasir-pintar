"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const database_1 = require("../../config/database");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const validate_middleware_1 = require("../../middlewares/validate.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate);
const settingsSchema = zod_1.z.object({
    store_name: zod_1.z.string().trim().min(1, 'Nama toko wajib diisi'),
    address: zod_1.z.string().trim().default(''),
    phone: zod_1.z.string().trim().default(''),
    receipt_footer: zod_1.z.string().trim().default('Terima kasih telah berbelanja!'),
    default_tax_enabled: zod_1.z.boolean().default(false),
    default_tax_rate: zod_1.z.number().min(0).max(100).default(11),
    paper_size: zod_1.z.enum(['58mm', '80mm']).default('58mm'),
});
router.get('/', async (_req, res, next) => {
    try {
        const settings = await database_1.db.queryOne('SELECT * FROM store_settings WHERE id = 1');
        res.json({ success: true, data: settings });
    }
    catch (err) {
        next(err);
    }
});
router.put('/', (0, auth_middleware_1.authorize)('admin'), (0, validate_middleware_1.validateBody)(settingsSchema), async (req, res, next) => {
    try {
        const b = req.body;
        await database_1.db.execute(`UPDATE store_settings
         SET store_name = $1, address = $2, phone = $3, receipt_footer = $4,
             default_tax_enabled = $5, default_tax_rate = $6, paper_size = $7,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = 1`, [
            b.store_name,
            b.address,
            b.phone,
            b.receipt_footer,
            b.default_tax_enabled ? 1 : 0,
            b.default_tax_rate,
            b.paper_size,
        ]);
        const updated = await database_1.db.queryOne('SELECT * FROM store_settings WHERE id = 1');
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
