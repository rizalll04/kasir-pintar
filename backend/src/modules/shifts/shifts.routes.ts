import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate);

const openShiftSchema = z.object({
  opening_cash: z.number().min(0, 'Modal awal kas tidak boleh negatif'),
  notes: z.string().trim().max(255).optional().nullable(),
});

const closeShiftSchema = z.object({
  actual_cash: z.number().min(0, 'Uang fisik di laci tidak boleh negatif'),
  notes: z.string().trim().max(255).optional().nullable(),
});

// Get currently open shift for logged-in user
router.get('/current', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shift = await db.queryOne(
      `SELECT s.*, u.name as cashier_name
       FROM cashier_shifts s
       JOIN users u ON u.id = s.user_id
       WHERE s.user_id = $1 AND s.status = 'open'
       ORDER BY s.id DESC LIMIT 1`,
      [req.user!.id]
    );
    res.json({ success: true, data: shift || null });
  } catch (err) {
    next(err);
  }
});

// Open shift (Buka Kasir)
router.post(
  '/open',
  validateBody(openShiftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { opening_cash, notes } = req.body as z.infer<typeof openShiftSchema>;

      const existing = await db.queryOne(
        `SELECT id FROM cashier_shifts WHERE user_id = $1 AND status = 'open'`,
        [req.user!.id]
      );
      if (existing) {
        throw new AppError('Anda masih memiliki shift kasir yang aktif. Tutup shift terlebih dahulu.', 400);
      }

      const created = await db.queryOne(
        `INSERT INTO cashier_shifts (user_id, opening_cash, total_cash_sales, total_non_cash_sales, expected_cash, status, notes)
         VALUES ($1, $2, 0, 0, $3, 'open', $4)
         RETURNING *`,
        [req.user!.id, opening_cash, opening_cash, notes || null]
      );

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Close shift (Tutup Kasir & hitung selisih kas)
router.post(
  '/close',
  validateBody(closeShiftSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { actual_cash, notes } = req.body as z.infer<typeof closeShiftSchema>;

      const active = await db.queryOne<{
        id: number;
        opening_cash: number;
        total_cash_sales: number;
        total_non_cash_sales: number;
      }>(
        `SELECT id, opening_cash, total_cash_sales, total_non_cash_sales
         FROM cashier_shifts
         WHERE user_id = $1 AND status = 'open'
         ORDER BY id DESC LIMIT 1`,
        [req.user!.id]
      );

      if (!active) {
        throw new AppError('Tidak ada shift aktif yang dapat ditutup.', 400);
      }

      // Recalculate exact totals from transactions linked to this shift
      const txSummary = await db.queryOne<{
        cash_sales: number | string | null;
        non_cash_sales: number | string | null;
      }>(
        `SELECT
           COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN grand_total ELSE 0 END), 0) as cash_sales,
           COALESCE(SUM(CASE WHEN payment_method != 'cash' THEN grand_total ELSE 0 END), 0) as non_cash_sales
         FROM transactions
         WHERE shift_id = $1 AND status = 'completed'`,
        [active.id]
      );

      const cashSales = Number(txSummary?.cash_sales || 0);
      const nonCashSales = Number(txSummary?.non_cash_sales || 0);
      const expectedCash = Number(active.opening_cash) + cashSales;
      const cashDifference = actual_cash - expectedCash;

      const closed = await db.queryOne(
        `UPDATE cashier_shifts
         SET closed_at = CURRENT_TIMESTAMP,
             total_cash_sales = $1,
             total_non_cash_sales = $2,
             expected_cash = $3,
             actual_cash = $4,
             cash_difference = $5,
             status = 'closed',
             notes = COALESCE($6, notes)
         WHERE id = $7
         RETURNING *`,
        [cashSales, nonCashSales, expectedCash, actual_cash, cashDifference, notes || null, active.id]
      );

      res.json({ success: true, data: closed });
    } catch (err) {
      next(err);
    }
  }
);

// List shift history (Admin sees all, Kasir sees own)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isKasir = req.user!.role === 'kasir';
    const rows = isKasir
      ? await db.query(
          `SELECT s.*, u.name as cashier_name
           FROM cashier_shifts s
           JOIN users u ON u.id = s.user_id
           WHERE s.user_id = $1
           ORDER BY s.opened_at DESC LIMIT 100`,
          [req.user!.id]
        )
      : await db.query(
          `SELECT s.*, u.name as cashier_name
           FROM cashier_shifts s
           JOIN users u ON u.id = s.user_id
           ORDER BY s.opened_at DESC LIMIT 100`
        );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

export default router;
