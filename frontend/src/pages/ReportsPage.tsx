import React, { useEffect, useState, useCallback } from 'react';
import { FileSpreadsheet, FileText, Download, Filter } from 'lucide-react';
import { api, formatDateTime, formatRupiah } from '../api/client';
import { User } from '../types';

interface SalesRow {
  id: number;
  invoice_number: string;
  created_at: string;
  cashier_name: string;
  payment_method: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  grand_total: number;
  total_cost: number;
}

interface SalesSummary {
  tx_count: number;
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  total_discount: number;
  total_tax: number;
}

export const ReportsPage: React.FC = () => {
  const today = new Date().toISOString().slice(0, 10);
  const firstDay = `${today.slice(0, 8)}01`;

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [userId, setUserId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');

  const [users, setUsers] = useState<User[]>([]);
  const [rows, setRows] = useState<SalesRow[]>([]);
  const [summary, setSummary] = useState<SalesSummary>({
    tx_count: 0,
    total_revenue: 0,
    total_cost: 0,
    gross_profit: 0,
    total_discount: 0,
    total_tax: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/users').then((res) => setUsers(res.data.data || []));
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/sales', {
        params: {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          user_id: userId || undefined,
          payment_method: paymentMethod || undefined,
        },
      });
      setRows(res.data.data.rows || []);
      setSummary(res.data.data.summary);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, userId, paymentMethod]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExport = async (format: 'xlsx' | 'csv' | 'pdf') => {
    const res = await api.get('/reports/export', {
      params: {
        format,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        user_id: userId || undefined,
        payment_method: paymentMethod || undefined,
      },
      responseType: 'blob',
    });

    const blob = new Blob([res.data]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-penjualan-${startDate}_sd_${endDate}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Filter className="w-4 h-4 text-emerald-600" />
            <span>Filter Laporan Penjualan</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleExport('xlsx')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel (.xlsx)
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
            <button
              onClick={() => handleExport('pdf')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Kasir</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Semua Kasir</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              Metode Pembayaran
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">Semua Metode</option>
              <option value="cash">Tunai (Cash)</option>
              <option value="qris">QRIS</option>
              <option value="transfer">Transfer Bank</option>
              <option value="ewallet">E-Wallet</option>
              <option value="card">Debit / Kredit</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Jumlah Transaksi</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{summary.tx_count}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Omzet</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">
            {formatRupiah(summary.total_revenue)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total HPP</div>
          <div className="text-xl font-extrabold text-slate-700 mt-1">
            {formatRupiah(summary.total_cost)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Est. Laba Kotor</div>
          <div className="text-xl font-extrabold text-blue-700 mt-1">
            {formatRupiah(summary.gross_profit)}
          </div>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Metode</th>
                <th className="px-4 py-3 text-right">Diskon</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Laba Kotor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Memuat laporan...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Tidak ada transaksi pada periode & filter ini.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {r.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(r.created_at)}
                    </td>
                    <td className="px-4 py-3">{r.cashier_name}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{r.payment_method}</td>
                    <td className="px-4 py-3 text-right text-rose-600">
                      {r.discount_amount > 0 ? `-${formatRupiah(r.discount_amount)}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatRupiah(r.grand_total)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatRupiah(Number(r.grand_total) - Number(r.total_cost))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
