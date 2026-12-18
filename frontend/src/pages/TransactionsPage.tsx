import React, { useEffect, useState } from 'react';
import { Receipt, Printer } from 'lucide-react';
import { api, formatDateTime, formatRupiah } from '../api/client';
import { TransactionRecord } from '../types';
import { ThermalReceiptModal } from '../components/receipt/ThermalReceiptModal';

export const TransactionsPage: React.FC = () => {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [selected, setSelected] = useState<TransactionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/transactions')
      .then((res) => setTransactions(res.data.data || []))
      .finally(() => setLoading(false));
  }, []);

  const openDetail = async (id: number) => {
    const res = await api.get(`/transactions/${id}`);
    setSelected(res.data.data);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 font-bold text-slate-900">
          <Receipt className="w-5 h-5 text-emerald-600" />
          <span>Riwayat Transaksi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">No. Invoice</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Memuat transaksi...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Belum ada transaksi.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {t.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(t.created_at)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.cashier_name}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {t.payment_method}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      {formatRupiah(t.grand_total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openDetail(t.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Struk / Cetak
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ThermalReceiptModal transaction={selected} onClose={() => setSelected(null)} />
    </div>
  );
};
