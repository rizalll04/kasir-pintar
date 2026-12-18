import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { X, Download, Printer } from 'lucide-react';
import { Product } from '../../types';
import { formatRupiah } from '../../api/client';

interface BarcodeModalProps {
  product: Product | null;
  onClose: () => void;
}

export const BarcodeModal: React.FC<BarcodeModalProps> = ({ product, onClose }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (product?.barcode && svgRef.current) {
      try {
        JsBarcode(svgRef.current, product.barcode, {
          format: product.barcode.length === 13 && /^\d+$/.test(product.barcode) ? 'EAN13' : 'CODE128',
          width: 2,
          height: 64,
          displayValue: true,
          fontSize: 14,
          margin: 10,
        });
      } catch {
        JsBarcode(svgRef.current, product.barcode, {
          format: 'CODE128',
          width: 2,
          height: 64,
          displayValue: true,
        });
      }
    }
  }, [product]);

  if (!product || !product.barcode) return null;

  const handleDownload = () => {
    if (!svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barcode-${product.sku}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (!svgRef.current) return;
    const win = window.open('', '_blank', 'width=400,height=320');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Label Barcode - ${product.name}</title></head>
        <body style="font-family:sans-serif;text-align:center;padding:16px;">
          <div style="font-weight:bold;font-size:14px;margin-bottom:4px;">${product.name}</div>
          <div style="font-size:13px;margin-bottom:8px;">${formatRupiah(product.sell_price)}</div>
          ${svgRef.current.outerHTML}
          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-900 text-lg">Label Barcode Produk</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="border border-dashed border-slate-300 rounded-xl p-5 flex flex-col items-center bg-slate-50">
          <div className="font-semibold text-slate-900 text-center">{product.name}</div>
          <div className="text-sm text-emerald-700 font-bold mb-3">
            {formatRupiah(product.sell_price)} / {product.unit}
          </div>
          <svg ref={svgRef} className="max-w-full bg-white rounded-lg p-2" />
        </div>

        <div className="mt-5 flex gap-3">
          <button
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-medium text-sm hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download SVG
          </button>
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak Label
          </button>
        </div>
      </div>
    </div>
  );
};
