import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate, authorize } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate);

const adjustmentSchema = z.object({
  product_id: z.number().int().positive(),
  type: z.enum(['in', 'out', 'adjustment']),
  qty: z.number().min(0, 'Jumlah harus >= 0'),
  notes: z.string().trim().max(255).optional(),
});

// Low Stock Alert list
router.get('/low-stock', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await db.query(
      `SELECT p.id, p.sku, p.barcode, p.name, p.stock, p.min_stock, p.unit, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = 1 AND p.stock <= p.min_stock
       ORDER BY (p.stock - p.min_stock) ASC, p.name ASC`
    );
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

// Stock movement history
router.get('/movements', authorize('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productId = req.query.product_id ? Number(req.query.product_id) : null;
    const type = req.query.type ? String(req.query.type) : null;
    const limit = Math.min(Number(req.query.limit || 100), 500);

    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (productId) {
      conditions.push(`sm.product_id = $${idx++}`);
      params.push(productId);
    }
    if (type) {
      conditions.push(`sm.type = $${idx++}`);
      params.push(type);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const rows = await db.query(
      `SELECT sm.*, p.name as product_name, p.sku, p.unit, u.name as user_name
       FROM stock_movements sm
       JOIN products p ON p.id = sm.product_id
       JOIN users u ON u.id = sm.user_id
       ${where}
       ORDER BY sm.created_at DESC, sm.id DESC
       LIMIT $${idx}`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Stock In / Stock Out / Stock Opname Adjustment
router.post(
  '/adjust',
  authorize('admin'),
  validateBody(adjustmentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { product_id, type, qty, notes } = req.body as z.infer<typeof adjustmentSchema>;

      const result = await db.transaction(async (tx) => {
        const product = await tx.queryOne<{ id: number; name: string; stock: number }>(
          'SELECT id, name, stock FROM products WHERE id = $1',
          [product_id]
        );
        if (!product) throw new AppError('Produk tidak ditemukan', 404);

        const stockBefore = Number(product.stock);
        let stockAfter = stockBefore;
        let qtyChange = 0;

        if (type === 'in') {
          if (qty <= 0) throw new AppError('Jumlah stok masuk harus lebih dari 0', 400);
          qtyChange = qty;
          stockAfter = stockBefore + qty;
        } else if (type === 'out') {
          if (qty <= 0) throw new AppError('Jumlah stok keluar harus lebih dari 0', 400);
          if (stockBefore < qty) {
            throw new AppError(`Stok ${product.name} tidak mencukupi (tersedia: ${stockBefore}).`, 400);
          }
          qtyChange = -qty;
          stockAfter = stockBefore - qty;
        } else {
          // Stock opname: qty adalah stok fisik aktual
          stockAfter = qty;
          qtyChange = stockAfter - stockBefore;
        }

        await tx.execute(
          'UPDATE products SET stock = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [stockAfter, product_id]
        );

        const movement = await tx.queryOne(
          `INSERT INTO stock_movements (product_id, user_id, type, qty_change, stock_before, stock_after, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [product_id, req.user!.id, type, qtyChange, stockBefore, stockAfter, notes || null]
        );

        return { movement, stock_before: stockBefore, stock_after: stockAfter };
      });

      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
