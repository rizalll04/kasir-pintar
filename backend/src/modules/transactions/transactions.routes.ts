import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../../config/database';
import { authenticate } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate.middleware';
import { AppError } from '../../middlewares/error.middleware';
import { generateInvoiceNumber } from '../../utils/invoice';

const router = Router();
router.use(authenticate);

const cartItemSchema = z.object({
  product_id: z.number().int().positive().nullable().optional(),
  is_custom_item: z.boolean().default(false),
  item_name: z.string().trim().min(1, 'Nama item wajib diisi').max(150),
  unit_price: z.number().min(0, 'Harga item tidak boleh negatif'),
  cost_price: z.number().min(0).optional(),
  qty: z.number().positive('Jumlah harus lebih dari 0'),
  discount_type: z.enum(['none', 'fixed', 'percent']).default('none'),
  discount_value: z.number().min(0).default(0),
});

const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, 'Keranjang tidak boleh kosong'),
  discount_type: z.enum(['none', 'fixed', 'percent']).default('none'),
  discount_value: z.number().min(0).default(0),
  tax_enabled: z.boolean().default(false),
  tax_rate: z.number().min(0).max(100).default(11),
  payment_method: z.enum(['cash', 'qris', 'transfer', 'ewallet', 'card']),
  amount_paid: z.number().min(0),
  notes: z.string().trim().max(255).optional().nullable(),
});

function calcDiscount(base: number, type: 'none' | 'fixed' | 'percent', value: number): number {
  if (type === 'fixed') return Math.min(base, Math.max(0, value));
  if (type === 'percent') return Math.min(base, Math.round((base * Math.min(100, Math.max(0, value))) / 100));
  return 0;
}

// Create transaction (Checkout ACID + potong stok otomatis + anti stok minus)
router.post(
  '/',
  validateBody(checkoutSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof checkoutSchema>;
      const userId = req.user!.id;

      const createdTx = await db.transaction(async (tx) => {
        // Check active shift if any (optional in Tahap 3, linked automatically when open)
        const activeShift = await tx.queryOne<{ id: number }>(
          `SELECT id FROM cashier_shifts WHERE user_id = $1 AND status = 'open' ORDER BY id DESC LIMIT 1`,
          [userId]
        );

        const resolvedItems: Array<{
          product_id: number | null;
          is_custom_item: number;
          item_name: string;
          sku: string | null;
          unit: string;
          cost_price: number;
          unit_price: number;
          qty: number;
          discount_type: 'none' | 'fixed' | 'percent';
          discount_value: number;
          discount_amount: number;
          subtotal: number;
        }> = [];

        let subtotal = 0;
        let totalCost = 0;

        // Validate & aggregate stock checks per product
        const qtyPerProduct = new Map<number, number>();
        for (const item of body.items) {
          if (!item.is_custom_item && item.product_id) {
            qtyPerProduct.set(
              item.product_id,
              (qtyPerProduct.get(item.product_id) || 0) + item.qty
            );
          }
        }

        const productCache = new Map<
          number,
          { id: number; name: string; sku: string; unit: string; cost_price: number; sell_price: number; stock: number }
        >();

        for (const [productId, requiredQty] of qtyPerProduct.entries()) {
          const prod = await tx.queryOne<{
            id: number;
            name: string;
            sku: string;
            unit: string;
            cost_price: number;
            sell_price: number;
            stock: number;
            is_active: number;
          }>(
            'SELECT id, name, sku, unit, cost_price, sell_price, stock, is_active FROM products WHERE id = $1',
            [productId]
          );

          if (!prod || Number(prod.is_active) !== 1) {
            throw new AppError(`Produk ID ${productId} tidak ditemukan atau tidak aktif.`, 400);
          }
          if (Number(prod.stock) < requiredQty) {
            throw new AppError(
              `Stok "${prod.name}" tidak mencukupi (tersedia: ${prod.stock} ${prod.unit}, diminta: ${requiredQty}).`,
              400
            );
          }
          productCache.set(productId, prod);
        }

        for (const item of body.items) {
          let sku: string | null = null;
          let unit = 'pcs';
          let costPrice = item.cost_price ?? 0;
          let unitPrice = item.unit_price;
          let itemName = item.item_name;

          if (!item.is_custom_item && item.product_id) {
            const prod = productCache.get(item.product_id)!;
            sku = prod.sku;
            unit = prod.unit;
            costPrice = Number(prod.cost_price);
            unitPrice = Number(prod.sell_price);
            itemName = prod.name;
          }

          const lineGross = unitPrice * item.qty;
          const lineDiscount = calcDiscount(lineGross, item.discount_type, item.discount_value);
          const lineSubtotal = Math.max(0, lineGross - lineDiscount);

          subtotal += lineSubtotal;
          totalCost += costPrice * item.qty;

          resolvedItems.push({
            product_id: item.is_custom_item ? null : item.product_id ?? null,
            is_custom_item: item.is_custom_item ? 1 : 0,
            item_name: itemName,
            sku,
            unit,
            cost_price: costPrice,
            unit_price: unitPrice,
            qty: item.qty,
            discount_type: item.discount_type,
            discount_value: item.discount_value,
            discount_amount: lineDiscount,
            subtotal: lineSubtotal,
          });
        }

        const totalDiscount = calcDiscount(subtotal, body.discount_type, body.discount_value);
        const afterDiscount = Math.max(0, subtotal - totalDiscount);
        const taxRate = body.tax_enabled ? body.tax_rate : 0;
        const taxAmount = body.tax_enabled ? Math.round((afterDiscount * taxRate) / 100) : 0;
        const grandTotal = afterDiscount + taxAmount;

        // Validasi pembayaran
        const amountPaid = body.payment_method === 'cash' ? body.amount_paid : grandTotal;
        if (amountPaid < grandTotal) {
          throw new AppError(
            `Uang pembayaran kurang. Total: Rp ${grandTotal.toLocaleString('id-ID')}, dibayar: Rp ${amountPaid.toLocaleString('id-ID')}.`,
            400
          );
        }
        const changeAmount = Math.max(0, amountPaid - grandTotal);

        const invoiceNumber = await generateInvoiceNumber(tx);

        const insertedTx = await tx.queryOne<{ id: number }>(
          `INSERT INTO transactions (
            invoice_number, shift_id, user_id, subtotal,
            discount_type, discount_value, discount_amount,
            tax_enabled, tax_rate, tax_amount,
            grand_total, total_cost, payment_method,
            amount_paid, change_amount, status, notes
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7,
            $8, $9, $10,
            $11, $12, $13,
            $14, $15, 'completed', $16
          ) RETURNING *`,
          [
            invoiceNumber,
            activeShift?.id ?? null,
            userId,
            subtotal,
            body.discount_type,
            body.discount_value,
            totalDiscount,
            body.tax_enabled ? 1 : 0,
            taxRate,
            taxAmount,
            grandTotal,
            totalCost,
            body.payment_method,
            amountPaid,
            changeAmount,
            body.notes || null,
          ]
        );

        const transactionId = insertedTx!.id;

        // Insert items
        for (const it of resolvedItems) {
          await tx.execute(
            `INSERT INTO transaction_items (
              transaction_id, product_id, is_custom_item, item_name, sku, unit,
              cost_price, unit_price, qty, discount_type, discount_value, discount_amount, subtotal
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [
              transactionId,
              it.product_id,
              it.is_custom_item,
              it.item_name,
              it.sku,
              it.unit,
              it.cost_price,
              it.unit_price,
              it.qty,
              it.discount_type,
              it.discount_value,
              it.discount_amount,
              it.subtotal,
            ]
          );
        }

        // Deduct stock & record stock_movements
        for (const [productId, deductQty] of qtyPerProduct.entries()) {
          const prod = productCache.get(productId)!;
          const stockBefore = Number(prod.stock);
          const stockAfter = stockBefore - deductQty;

          await tx.execute(
            'UPDATE products SET stock = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [stockAfter, productId]
          );

          await tx.execute(
            `INSERT INTO stock_movements (product_id, user_id, type, qty_change, stock_before, stock_after, reference_id, notes)
             VALUES ($1, $2, 'sale', $3, $4, $5, $6, $7)`,
            [
              productId,
              userId,
              -deductQty,
              stockBefore,
              stockAfter,
              invoiceNumber,
              `Penjualan ${invoiceNumber}`,
            ]
          );
        }

        // Update shift totals if shift is open
        if (activeShift) {
          if (body.payment_method === 'cash') {
            await tx.execute(
              `UPDATE cashier_shifts
               SET total_cash_sales = total_cash_sales + $1,
                   expected_cash = expected_cash + $2
               WHERE id = $3`,
              [grandTotal, grandTotal, activeShift.id]
            );
          } else {
            await tx.execute(
              `UPDATE cashier_shifts
               SET total_non_cash_sales = total_non_cash_sales + $1
               WHERE id = $2`,
              [grandTotal, activeShift.id]
            );
          }
        }

        return {
          ...insertedTx,
          cashier_name: req.user!.name,
          items: resolvedItems,
        };
      });

      res.status(201).json({ success: true, data: createdTx });
    } catch (err) {
      next(err);
    }
  }
);

// List transactions (Admin sees all, Kasir sees own transactions)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const startDate = req.query.start_date ? String(req.query.start_date) : null;
    const endDate = req.query.end_date ? String(req.query.end_date) : null;
    const paymentMethod = req.query.payment_method ? String(req.query.payment_method) : null;
    const filterUserId = req.query.user_id ? Number(req.query.user_id) : null;
    const limit = Math.min(Number(req.query.limit || 100), 500);

    const conditions: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (req.user!.role === 'kasir') {
      conditions.push(`t.user_id = $${idx++}`);
      params.push(req.user!.id);
    } else if (filterUserId) {
      conditions.push(`t.user_id = $${idx++}`);
      params.push(filterUserId);
    }

    if (paymentMethod) {
      conditions.push(`t.payment_method = $${idx++}`);
      params.push(paymentMethod);
    }
    if (startDate) {
      conditions.push(`DATE(t.created_at) >= $${idx++}`);
      params.push(startDate);
    }
    if (endDate) {
      conditions.push(`DATE(t.created_at) <= $${idx++}`);
      params.push(endDate);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const rows = await db.query(
      `SELECT t.*, u.name as cashier_name
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       ${where}
       ORDER BY t.created_at DESC, t.id DESC
       LIMIT $${idx}`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
});

// Detail transaction + items (for receipt reprint)
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    const tx = await db.queryOne<{ id: number; user_id: number }>(
      `SELECT t.*, u.name as cashier_name
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       WHERE t.id = $1`,
      [id]
    );
    if (!tx) throw new AppError('Transaksi tidak ditemukan', 404);
    if (req.user!.role === 'kasir' && Number(tx.user_id) !== req.user!.id) {
      throw new AppError('Anda tidak berhak melihat transaksi kasir lain.', 403);
    }

    const items = await db.query(
      'SELECT * FROM transaction_items WHERE transaction_id = $1 ORDER BY id ASC',
      [id]
    );

    res.json({ success: true, data: { ...tx, items } });
  } catch (err) {
    next(err);
  }
});

export default router;
