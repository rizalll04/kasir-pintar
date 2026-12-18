import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate);

const holdSchema = z.object({
  label: z.string().trim().min(1, 'Label antrean wajib diisi').max(100),
  cart_payload: z.unknown(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db.query<{
      id: number;
      user_id: number;
      label: string;
      cart_payload: string;
      created_at: string;
    }>(
      'SELECT * FROM held_carts WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user!.id]
    );

    const parsed = rows.map((r) => ({
      ...r,
      cart_payload: JSON.parse(r.cart_payload),
    }));

    res.json({ success: true, data: parsed });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(holdSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { label, cart_payload } = req.body as z.infer<typeof holdSchema>;
    const created = await db.queryOne<{
      id: number;
      label: string;
      cart_payload: string;
      created_at: string;
    }>(
      `INSERT INTO held_carts (user_id, label, cart_payload)
       VALUES ($1, $2, $3) RETURNING *`,
      [req.user!.id, label, JSON.stringify(cart_payload)]
    );

    res.status(201).json({
      success: true,
      data: {
        ...created,
        cart_payload: JSON.parse(created!.cart_payload),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const { rowCount } = await db.execute(
      'DELETE FROM held_carts WHERE id = $1 AND user_id = $2',
      [id, req.user!.id]
    );
    if (rowCount === 0) throw new AppError('Data parkir transaksi tidak ditemukan', 404);
    res.json({ success: true, message: 'Parkir transaksi dihapus' });
  } catch (err) {
    next(err);
  }
});

export default router;
