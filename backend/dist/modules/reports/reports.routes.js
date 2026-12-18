"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const exceljs_1 = __importDefault(require("exceljs"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const database_1 = require("../../config/database");
const auth_middleware_1 = require("../../middlewares/auth.middleware");
const router = (0, express_1.Router)();
router.use(auth_middleware_1.authenticate, (0, auth_middleware_1.authorize)('admin'));
function formatDateIso(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
function formatRupiah(n) {
    return `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;
}
// Dashboard KPI + Sales Chart (7/30 days) + Top Products
router.get('/dashboard', async (req, res, next) => {
    try {
        const days = Number(req.query.days) === 30 ? 30 : 7;
        const today = formatDateIso(new Date());
        const startDateObj = new Date();
        startDateObj.setDate(startDateObj.getDate() - (days - 1));
        const startDate = formatDateIso(startDateObj);
        // Today's summary
        const todayStats = await database_1.db.queryOne(`SELECT
         COALESCE(SUM(grand_total), 0) as revenue,
         COALESCE(SUM(total_cost), 0) as total_cost,
         COUNT(*) as tx_count
       FROM transactions
       WHERE status = 'completed' AND DATE(created_at) = $1`, [today]);
        const lowStockRow = await database_1.db.queryOne(`SELECT COUNT(*) as count FROM products WHERE is_active = 1 AND stock <= min_stock`);
        // Daily sales chart for last N days
        const dailyRows = await database_1.db.query(`SELECT
         DATE(created_at) as sale_date,
         COALESCE(SUM(grand_total), 0) as revenue,
         COALESCE(SUM(grand_total - total_cost), 0) as profit,
         COUNT(*) as tx_count
       FROM transactions
       WHERE status = 'completed' AND DATE(created_at) >= $1
       GROUP BY DATE(created_at)
       ORDER BY sale_date ASC`, [startDate]);
        // Fill missing dates with 0 so chart is smooth
        const dailyMap = new Map();
        for (const r of dailyRows) {
            const key = String(r.sale_date).slice(0, 10);
            dailyMap.set(key, {
                revenue: Number(r.revenue || 0),
                profit: Number(r.profit || 0),
                tx_count: Number(r.tx_count || 0),
            });
        }
        const chart = [];
        for (let i = 0; i < days; i++) {
            const d = new Date(startDateObj);
            d.setDate(startDateObj.getDate() + i);
            const key = formatDateIso(d);
            const val = dailyMap.get(key) || { revenue: 0, profit: 0, tx_count: 0 };
            chart.push({ date: key, ...val });
        }
        // Top selling products (last N days)
        const topProducts = await database_1.db.query(`SELECT
         ti.item_name,
         ti.sku,
         SUM(ti.qty) as total_qty,
         SUM(ti.subtotal) as total_revenue
       FROM transaction_items ti
       JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.status = 'completed' AND DATE(t.created_at) >= $1
       GROUP BY ti.item_name, ti.sku
       ORDER BY total_qty DESC
       LIMIT 10`, [startDate]);
        const revenueToday = Number(todayStats?.revenue || 0);
        const costToday = Number(todayStats?.total_cost || 0);
        res.json({
            success: true,
            data: {
                today: {
                    revenue: revenueToday,
                    gross_profit: revenueToday - costToday,
                    tx_count: Number(todayStats?.tx_count || 0),
                    low_stock_count: Number(lowStockRow?.count || 0),
                },
                chart,
                top_products: topProducts.map((p) => ({
                    item_name: p.item_name,
                    sku: p.sku,
                    total_qty: Number(p.total_qty || 0),
                    total_revenue: Number(p.total_revenue || 0),
                })),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
async function querySalesReport(query) {
    const startDate = query.start_date ? String(query.start_date) : null;
    const endDate = query.end_date ? String(query.end_date) : null;
    const userId = query.user_id ? Number(query.user_id) : null;
    const paymentMethod = query.payment_method ? String(query.payment_method) : null;
    const conditions = ["t.status = 'completed'"];
    const params = [];
    let idx = 1;
    if (startDate) {
        conditions.push(`DATE(t.created_at) >= $${idx++}`);
        params.push(startDate);
    }
    if (endDate) {
        conditions.push(`DATE(t.created_at) <= $${idx++}`);
        params.push(endDate);
    }
    if (userId) {
        conditions.push(`t.user_id = $${idx++}`);
        params.push(userId);
    }
    if (paymentMethod) {
        conditions.push(`t.payment_method = $${idx++}`);
        params.push(paymentMethod);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const rows = await database_1.db.query(`SELECT t.id, t.invoice_number, t.created_at, u.name as cashier_name,
            t.payment_method, t.subtotal, t.discount_amount, t.tax_amount,
            t.grand_total, t.total_cost
     FROM transactions t
     JOIN users u ON u.id = t.user_id
     ${where}
     ORDER BY t.created_at DESC`, params);
    const summary = rows.reduce((acc, r) => {
        acc.tx_count += 1;
        acc.total_revenue += Number(r.grand_total || 0);
        acc.total_cost += Number(r.total_cost || 0);
        acc.total_discount += Number(r.discount_amount || 0);
        acc.total_tax += Number(r.tax_amount || 0);
        return acc;
    }, { tx_count: 0, total_revenue: 0, total_cost: 0, total_discount: 0, total_tax: 0 });
    return {
        rows,
        summary: {
            ...summary,
            gross_profit: summary.total_revenue - summary.total_cost,
        },
    };
}
// Filtered Sales Report JSON
router.get('/sales', async (req, res, next) => {
    try {
        const result = await querySalesReport(req.query);
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
});
// Export Sales Report (.xlsx / .csv / .pdf)
router.get('/export', async (req, res, next) => {
    try {
        const format = String(req.query.format || 'xlsx').toLowerCase();
        const { rows, summary } = await querySalesReport(req.query);
        const settings = await database_1.db.queryOne('SELECT store_name FROM store_settings WHERE id = 1');
        const storeName = settings?.store_name || 'KasirPro Mart';
        const stamp = formatDateIso(new Date());
        if (format === 'csv') {
            const header = 'No Invoice,Tanggal,Kasir,Metode,Subtotal,Diskon,PPN,Total,HPP,Laba Kotor';
            const lines = rows.map((r) => {
                const profit = Number(r.grand_total) - Number(r.total_cost);
                return [
                    r.invoice_number,
                    `"${r.created_at}"`,
                    `"${r.cashier_name}"`,
                    r.payment_method.toUpperCase(),
                    r.subtotal,
                    r.discount_amount,
                    r.tax_amount,
                    r.grand_total,
                    r.total_cost,
                    profit,
                ].join(',');
            });
            const csv = [header, ...lines].join('\n');
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="laporan-penjualan-${stamp}.csv"`);
            res.send(csv);
            return;
        }
        if (format === 'pdf') {
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename="laporan-penjualan-${stamp}.pdf"`);
            const doc = new pdfkit_1.default({ margin: 40, size: 'A4' });
            doc.pipe(res);
            doc.fontSize(16).font('Helvetica-Bold').text(`Laporan Penjualan - ${storeName}`);
            doc.fontSize(10).font('Helvetica').text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`);
            doc.moveDown(0.8);
            doc.fontSize(10).font('Helvetica-Bold').text('Ringkasan:');
            doc.font('Helvetica').text(`Jumlah Transaksi : ${summary.tx_count}`);
            doc.text(`Total Omzet      : ${formatRupiah(summary.total_revenue)}`);
            doc.text(`Total HPP        : ${formatRupiah(summary.total_cost)}`);
            doc.text(`Est. Laba Kotor  : ${formatRupiah(summary.gross_profit)}`);
            doc.moveDown(1);
            // Table Header
            const yStart = doc.y;
            doc.font('Helvetica-Bold').fontSize(9);
            doc.text('Invoice', 40, yStart, { width: 115 });
            doc.text('Tanggal', 155, yStart, { width: 95 });
            doc.text('Kasir', 250, yStart, { width: 75 });
            doc.text('Metode', 325, yStart, { width: 55 });
            doc.text('Total', 380, yStart, { width: 85, align: 'right' });
            doc.text('Laba', 465, yStart, { width: 90, align: 'right' });
            doc.moveTo(40, yStart + 14).lineTo(555, yStart + 14).stroke();
            doc.moveDown(0.8);
            doc.font('Helvetica').fontSize(8.5);
            for (const r of rows) {
                if (doc.y > 750)
                    doc.addPage();
                const y = doc.y;
                const profit = Number(r.grand_total) - Number(r.total_cost);
                doc.text(r.invoice_number, 40, y, { width: 115 });
                doc.text(String(r.created_at).slice(0, 16), 155, y, { width: 95 });
                doc.text(r.cashier_name, 250, y, { width: 75 });
                doc.text(r.payment_method.toUpperCase(), 325, y, { width: 55 });
                doc.text(formatRupiah(Number(r.grand_total)), 380, y, { width: 85, align: 'right' });
                doc.text(formatRupiah(profit), 465, y, { width: 90, align: 'right' });
                doc.moveDown(0.5);
            }
            doc.end();
            return;
        }
        // Default: Excel (.xlsx)
        const wb = new exceljs_1.default.Workbook();
        const ws = wb.addWorksheet('Laporan Penjualan');
        ws.columns = [
            { header: 'No. Invoice', key: 'invoice_number', width: 22 },
            { header: 'Tanggal', key: 'created_at', width: 22 },
            { header: 'Kasir', key: 'cashier_name', width: 18 },
            { header: 'Metode Bayar', key: 'payment_method', width: 15 },
            { header: 'Subtotal', key: 'subtotal', width: 15 },
            { header: 'Diskon', key: 'discount_amount', width: 14 },
            { header: 'PPN', key: 'tax_amount', width: 14 },
            { header: 'Total Bayar', key: 'grand_total', width: 16 },
            { header: 'HPP', key: 'total_cost', width: 15 },
            { header: 'Laba Kotor', key: 'profit', width: 16 },
        ];
        ws.getRow(1).font = { bold: true };
        for (const r of rows) {
            ws.addRow({
                invoice_number: r.invoice_number,
                created_at: String(r.created_at),
                cashier_name: r.cashier_name,
                payment_method: r.payment_method.toUpperCase(),
                subtotal: Number(r.subtotal),
                discount_amount: Number(r.discount_amount),
                tax_amount: Number(r.tax_amount),
                grand_total: Number(r.grand_total),
                total_cost: Number(r.total_cost),
                profit: Number(r.grand_total) - Number(r.total_cost),
            });
        }
        ws.addRow({});
        const sumRow = ws.addRow({
            invoice_number: 'TOTAL',
            grand_total: summary.total_revenue,
            total_cost: summary.total_cost,
            profit: summary.gross_profit,
        });
        sumRow.font = { bold: true };
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="laporan-penjualan-${stamp}.xlsx"`);
        await wb.xlsx.write(res);
        res.end();
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
