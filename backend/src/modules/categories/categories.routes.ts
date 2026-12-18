import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate, authorize } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate);

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi').max(80),
  description: z.string().trim().max(255).optional().nullable(),
});

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await db.query(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       GROUP BY c.id
       ORDER BY c.name ASC`
    );
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authorize('admin'),
  validateBody(categorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, description } = req.body as z.infer<typeof categorySchema>;
      const created = await db.queryOne(
        'INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING *',
        [name, description || null]
      );
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  authorize('admin'),
  validateBody(categorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id);
      const { name, description } = req.body as z.infer<typeof categorySchema>;
      const updated = await db.queryOne(
        'UPDATE categories SET name = $1, description = $2 WHERE id = $3 RETURNING *',
        [name, description || null, id]
      );
      if (!updated) throw new AppError('Kategori tidak ditemukan', 404);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', authorize('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const { rowCount } = await db.execute('DELETE FROM categories WHERE id = $1', [id]);
    if (rowCount === 0) throw new AppError('Kategori tidak ditemukan', 404);
    res.json({ success: true, message: 'Kategori berhasil dihapus' });
  } catch (err) {
    next(err);
  }
});

export default router;
