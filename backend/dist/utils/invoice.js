"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateInvoiceNumber = generateInvoiceNumber;
async function generateInvoiceNumber(tx) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const prefix = `INV-${y}${m}${d}-`;
    const last = await tx.queryOne(`SELECT invoice_number FROM transactions
     WHERE invoice_number LIKE $1
     ORDER BY id DESC LIMIT 1`, [`${prefix}%`]);
    let nextSeq = 1;
    if (last?.invoice_number) {
        const parts = last.invoice_number.split('-');
        const lastNum = Number(parts[parts.length - 1]);
        if (!Number.isNaN(lastNum))
            nextSeq = lastNum + 1;
    }
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}
