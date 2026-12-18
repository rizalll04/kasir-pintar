import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Printer, Download, MessageCircle, X } from 'lucide-react';
import { api, formatDateTime, formatRupiah } from '../../api/client';
import { StoreSettings, TransactionRecord } from '../../types';

interface ThermalReceiptModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  transaction,
  onClose,
}) => {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>('58mm');

  useEffect(() => {
    if (!transaction) return;
    api.get('/settings').then((res) => {
      const s = res.data.data as StoreSettings | null;
      if (s) {
        setSettings(s);
        setPaperSize(s.paper_size || '58mm');
      }
    });
  }, [transaction]);

  if (!transaction) return null;

  const storeName = settings?.store_name || 'KasirPro Mart';
  const storeAddress = settings?.address || '';
  const storePhone = settings?.phone || '';
  const footer = settings?.receipt_footer || 'Terima kasih telah berbelanja!';
  const items = transaction.items || [];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const widthMm = paperSize === '80mm' ? 80 : 58;
    const estHeight = Math.max(110, 78 + items.length * 10);
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [widthMm, estHeight],
    });

    const margin = 4;
    const rightX = widthMm - margin;
    let y = 7;

    doc.setFont('courier', 'bold');
    doc.setFontSize(paperSize === '80mm' ? 11 : 9.5);
    doc.text(storeName, widthMm / 2, y, { align: 'center' });
    y += 4;

    doc.setFont('courier', 'normal');
    doc.setFontSize(paperSize === '80mm' ? 8 : 7);
    if (storeAddress) {
      doc.text(storeAddress, widthMm / 2, y, { align: 'center', maxWidth: widthMm - 8 });
      y += 4;
    }
    if (storePhone) {
      doc.text(`Telp: ${storePhone}`, widthMm / 2, y, { align: 'center' });
      y += 4;
    }

    doc.text('-'.repeat(paperSize === '80mm' ? 42 : 30), margin, y);
    y += 4;

    doc.text(`No : ${transaction.invoice_number}`, margin, y);
    y += 3.5;
    doc.text(`Tgl: ${formatDateTime(transaction.created_at)}`, margin, y);
    y += 3.5;
    doc.text(`Ksr: ${transaction.cashier_name || '-'}`, margin, y);
    y += 4;
    doc.text('-'.repeat(paperSize === '80mm' ? 42 : 30), margin, y);
    y += 4;

    for (const it of items) {
      doc.text(it.item_name.slice(0, paperSize === '80mm' ? 36 : 26), margin, y);
      y += 3.5;
      doc.text(`${it.qty} ${it.unit} x ${formatRupiah(it.unit_price)}`, margin, y);
      doc.text(formatRupiah(it.subtotal), rightX, y, { align: 'right' });
      y += 4;
    }

    doc.text('-'.repeat(paperSize === '80mm' ? 42 : 30), margin, y);
    y += 4;

    doc.text('Subtotal', margin, y);
    doc.text(formatRupiah(transaction.subtotal), rightX, y, { align: 'right' });
    y += 3.8;

    if (transaction.discount_amount > 0) {
      doc.text('Diskon', margin, y);
      doc.text(`-${formatRupiah(transaction.discount_amount)}`, rightX, y, { align: 'right' });
      y += 3.8;
    }
    if (transaction.tax_amount > 0) {
      doc.text(`PPN (${transaction.tax_rate}%)`, margin, y);
      doc.text(formatRupiah(transaction.tax_amount), rightX, y, { align: 'right' });
      y += 3.8;
    }

    doc.setFont('courier', 'bold');
    doc.text('TOTAL', margin, y);
    doc.text(formatRupiah(transaction.grand_total), rightX, y, { align: 'right' });
    y += 4.2;

    doc.setFont('courier', 'normal');
    doc.text(`Bayar (${transaction.payment_method.toUpperCase()})`, margin, y);
    doc.text(formatRupiah(transaction.amount_paid), rightX, y, { align: 'right' });
    y += 3.8;

    doc.text('Kembalian', margin, y);
    doc.text(formatRupiah(transaction.change_amount), rightX, y, { align: 'right' });
    y += 6;

    doc.text(footer, widthMm / 2, y, { align: 'center', maxWidth: widthMm - 8 });
    doc.save(`struk-${transaction.invoice_number}.pdf`);
  };

  const handleShareWhatsApp = () => {
    const lines = [
      `*${storeName}*`,
      storeAddress ? storeAddress : '',
      `No: ${transaction.invoice_number}`,
      `Tanggal: ${formatDateTime(transaction.created_at)}`,
      `Kasir: ${transaction.cashier_name || '-'}`,
      '------------------------',
      ...items.map(
        (it) =>
          `${it.item_name}\n  ${it.qty} ${it.unit} x ${formatRupiah(it.unit_price)} = ${formatRupiah(it.subtotal)}`
      ),
      '------------------------',
      `Subtotal: ${formatRupiah(transaction.subtotal)}`,
      transaction.discount_amount > 0
        ? `Diskon: -${formatRupiah(transaction.discount_amount)}`
        : '',
      transaction.tax_amount > 0
        ? `PPN (${transaction.tax_rate}%): ${formatRupiah(transaction.tax_amount)}`
        : '',
      `*TOTAL: ${formatRupiah(transaction.grand_total)}*`,
      `Bayar (${transaction.payment_method.toUpperCase()}): ${formatRupiah(transaction.amount_paid)}`,
      `Kembalian: ${formatRupiah(transaction.change_amount)}`,
      '',
      footer,
    ].filter(Boolean);

    const url = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden my-6">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 text-sm">Struk Transaksi</span>
            <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setPaperSize('58mm')}
                className={`px-2 py-0.5 font-semibold cursor-pointer ${
                  paperSize === '58mm' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperSize('80mm')}
                className={`px-2 py-0.5 font-semibold cursor-pointer ${
                  paperSize === '80mm' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                }`}
              >
                80mm
              </button>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-200 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Printable Thermal Receipt Preview */}
        <div className="p-5 bg-slate-100 flex justify-center max-h-[60vh] overflow-y-auto">
          <div
            id="thermal-receipt-print"
            className={`paper-${paperSize} bg-white text-slate-900 font-mono shadow-sm border border-slate-200 p-4 ${
              paperSize === '58mm' ? 'w-[240px] text-[11px]' : 'w-[320px] text-[12px]'
            }`}
          >
            <div className="text-center pb-2 border-b border-dashed border-slate-400">
              <div className="font-bold text-sm uppercase">{storeName}</div>
              {storeAddress && <div className="text-[10px] mt-0.5">{storeAddress}</div>}
              {storePhone && <div className="text-[10px]">Telp: {storePhone}</div>}
            </div>

            <div className="py-2 border-b border-dashed border-slate-400 text-[10px] space-y-0.5">
              <div className="flex justify-between">
                <span>No:</span>
                <span>{transaction.invoice_number}</span>
              </div>
              <div className="flex justify-between">
                <span>Tgl:</span>
                <span>{formatDateTime(transaction.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span>{transaction.cashier_name || '-'}</span>
              </div>
            </div>

            <div className="py-2 border-b border-dashed border-slate-400 space-y-1.5">
              {items.map((it, i) => (
                <div key={i}>
                  <div className="font-semibold leading-tight">{it.item_name}</div>
                  <div className="flex justify-between text-[10px]">
                    <span>
                      {it.qty} {it.unit} x {formatRupiah(it.unit_price)}
                      {it.discount_amount > 0 ? ` (-${formatRupiah(it.discount_amount)})` : ''}
                    </span>
                    <span className="font-semibold">{formatRupiah(it.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="py-2 border-b border-dashed border-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.discount_amount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-{formatRupiah(transaction.discount_amount)}</span>
                </div>
              )}
              {transaction.tax_amount > 0 && (
                <div className="flex justify-between">
                  <span>PPN ({transaction.tax_rate}%)</span>
                  <span>{formatRupiah(transaction.tax_amount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-xs pt-1">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.grand_total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Bayar ({transaction.payment_method.toUpperCase()})</span>
                <span>{formatRupiah(transaction.amount_paid)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kembalian</span>
                <span>{formatRupiah(transaction.change_amount)}</span>
              </div>
            </div>

            <div className="pt-3 text-center text-[10px] leading-relaxed">{footer}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 border-t border-slate-200 grid grid-cols-3 gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
          <button
            onClick={handleDownloadPdf}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
          <button
            onClick={handleShareWhatsApp}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
};
