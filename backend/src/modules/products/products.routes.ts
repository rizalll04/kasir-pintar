import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate, authorize } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';

const router = Router();
router.use(authenticate);

const uploadDir = path.resolve(__dirname, '../../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `prod-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new AppError('Format gambar harus JPG, PNG, atau WEBP (maks. 2MB).', 400));
  },
});

const productSchema = z.object({
  category_id: z.number().int().positive().nullable().optional(),
  sku: z.string().trim().min(1, 'SKU wajib diisi').max(50),
  barcode: z.string().trim().max(64).nullable().optional(),
  name: z.string().trim().min(1, 'Nama produk wajib diisi').max(150),
  cost_price: z.number().min(0, 'Harga beli (HPP) tidak boleh negatif'),
  sell_price: z.number().min(0, 'Harga jual tidak boleh negatif'),
  stock: z.number().min(0, 'Stok tidak boleh negatif').optional(),
  min_stock: z.number().min(0, 'Stok minimum tidak boleh negatif').default(5),
  unit: z.string().trim().min(1).max(30).default('pcs'),
  image_url: z.string().trim().nullable().optional(),
  is_active: z.boolean().optional(),
});

// Generate valid EAN-13 barcode (prefix 200 for local/in-store items)
function generateEan13(): string {
  const randomDigits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('');
  const base12 = `200${randomDigits}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${base12}${checkDigit}`;
}

// Generate unique barcode for local products
router.get('/generate-barcode', authorize('admin'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = generateEan13();
      const exists = await db.queryOne('SELECT id FROM products WHERE barcode = $1', [candidate]);
      if (!exists) {
        res.json({ success: true, data: { barcode: candidate } });
        return;
      }
    }
    throw new AppError('Gagal menghasilkan barcode unik, silakan coba lagi.', 500);
  } catch (err) {
    next(err);
  }
});

// Upload product image
router.post(
  '/upload-image',
  authorize('admin'),
  upload.single('image'),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) throw new AppError('File gambar tidak ditemukan.', 400);
      res.json({
        success: true,
        data: { image_url: `/uploads/${req.file.filename}` },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Exact barcode lookup for POS scanner
router.get('/barcode/:code', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = String(req.params.code || '').trim();
    const product = await db.queryOne(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = 1 AND (p.barcode = $1 OR p.sku = $2)`,
      [code, code]
    );
    if (!product) {
      throw new AppError(`Produk dengan barcode "${code}" tidak ditemukan.`, 404);
    }
    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
});

// List & live search products
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
    const includeInactive = req.query.include_inactive === 'true' && req.user?.role === 'admin';
    const lowStockOnly = req.query.low_stock === 'true';

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIdx = 1;

    if (!includeInactive) {
      conditions.push('p.is_active = 1');
    }
    if (categoryId) {
      conditions.push(`p.category_id = $${paramIdx++}`);
      params.push(categoryId);
    }
    if (lowStockOnly) {
      conditions.push('p.stock <= p.min_stock');
    }
    if (search) {
      const like = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(p.name) LIKE $${paramIdx++} OR LOWER(p.sku) LIKE $${paramIdx++} OR LOWER(COALESCE(p.barcode, '')) LIKE $${paramIdx++} OR LOWER(COALESCE(c.name, '')) LIKE $${paramIdx++})`
      );
      params.push(like, like, like, like);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const products = await db.query(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY p.name ASC`,
      params
    );

    res.json({ success: true, data: products });
  } catch (err) {
    next(err);
  }
});

// Create product
router.post(
  '/',
  authorize('admin'),
  validateBody(productSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body as z.infer<typeof productSchema>;
      const initialStock = b.stock ?? 0;

      const created = await db.transaction(async (tx) => {
        const product = await tx.queryOne<{ id: number }>(
          `INSERT INTO products (category_id, sku, barcode, name, cost_price, sell_price, stock, min_stock, unit, image_url, is_active)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 1)
           RETURNING *`,
          [
            b.category_id ?? null,
            b.sku.toUpperCase(),
            b.barcode ? b.barcode.trim() : null,
            b.name,
            b.cost_price,
            b.sell_price,
            initialStock,
            b.min_stock,
            b.unit,
            b.image_url || null,
          ]
        );

        if (product && initialStock > 0) {
          await tx.execute(
            `INSERT INTO stock_movements (product_id, user_id, type, qty_change, stock_before, stock_after, notes)
             VALUES ($1, $2, 'in', $3, 0, $4, 'Stok awal produk baru')`,
            [product.id, req.user!.id, initialStock, initialStock]
          );
        }

        return product;
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Update product
router.put(
  '/:id',
  authorize('admin'),
  validateBody(productSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = Number(req.params.id);
      const b = req.body as z.infer<typeof productSchema>;
      const existing = await db.queryOne<{ id: number; stock: number; is_active: number }>(
        'SELECT id, stock, is_active FROM products WHERE id = $1',
        [id]
      );
      if (!existing) throw new AppError('Produk tidak ditemukan', 404);

      const isActive = b.is_active === undefined ? existing.is_active : b.is_active ? 1 : 0;

      const updated = await db.queryOne(
        `UPDATE products
         SET category_id = $1, sku = $2, barcode = $3, name = $4,
             cost_price = $5, sell_price = $6, min_stock = $7, unit = $8,
             image_url = $9, is_active = $10, updated_at = CURRENT_TIMESTAMP
         WHERE id = $11
         RETURNING *`,
        [
          b.category_id ?? null,
          b.sku.toUpperCase(),
          b.barcode ? b.barcode.trim() : null,
          b.name,
          b.cost_price,
          b.sell_price,
          b.min_stock,
          b.unit,
          b.image_url ?? null,
          isActive,
          id,
        ]
      );

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Soft delete / archive product (agar riwayat transaksi tetap utuh)
router.delete('/:id', authorize('admin'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const { rowCount } = await db.execute(
      'UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [id]
    );
    if (rowCount === 0) throw new AppError('Produk tidak ditemukan', 404);
    res.json({ success: true, message: 'Produk berhasil dinonaktifkan' });
  } catch (err) {
    next(err);
  }
});

export default router;
