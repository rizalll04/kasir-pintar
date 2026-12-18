import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate, authorize } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';

const router = Router();
router.use(authenticate);

const settingsSchema = z.object({
  store_name: z.string().trim().min(1, 'Nama toko wajib diisi'),
  address: z.string().trim().default(''),
  phone: z.string().trim().default(''),
  receipt_footer: z.string().trim().default('Terima kasih telah berbelanja!'),
  default_tax_enabled: z.boolean().default(false),
  default_tax_rate: z.number().min(0).max(100).default(11),
  paper_size: z.enum(['58mm', '80mm']).default('58mm'),
});

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await db.queryOne('SELECT * FROM store_settings WHERE id = 1');
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/',
  authorize('admin'),
  validateBody(settingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body as z.infer<typeof settingsSchema>;
      await db.execute(
        `UPDATE store_settings
         SET store_name = $1, address = $2, phone = $3, receipt_footer = $4,
             default_tax_enabled = $5, default_tax_rate = $6, paper_size = $7,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = 1`,
        [
          b.store_name,
          b.address,
          b.phone,
          b.receipt_footer,
          b.default_tax_enabled ? 1 : 0,
          b.default_tax_rate,
          b.paper_size,
        ]
      );
      const updated = await db.queryOne('SELECT * FROM store_settings WHERE id = 1');
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
