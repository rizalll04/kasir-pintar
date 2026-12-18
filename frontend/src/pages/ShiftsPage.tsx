import React, { useEffect, useState, useCallback } from 'react';
import { Clock, PlayCircle, StopCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, formatDateTime, formatRupiah } from '../api/client';

interface ShiftRecord {
  id: number;
  user_id: number;
  cashier_name: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  total_cash_sales: number;
  total_non_cash_sales: number;
  expected_cash: number;
  actual_cash: number | null;
  cash_difference: number | null;
  status: 'open' | 'closed';
  notes: string | null;
}

export const ShiftsPage: React.FC = () => {
  const [currentShift, setCurrentShift] = useState<ShiftRecord | null>(null);
  const [history, setHistory] = useState<ShiftRecord[]>([]);
  const [openingCash, setOpeningCash] = useState('200000');
  const [actualCash, setActualCash] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [curRes, histRes] = await Promise.all([api.get('/shifts/current'), api.get('/shifts')]);
      const cur = curRes.data.data as ShiftRecord | null;
      setCurrentShift(cur);
      setHistory(histRes.data.data || []);
      if (cur) setActualCash(String(cur.expected_cash));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await api.post('/shifts/open', {
        opening_cash: Number(openingCash || 0),
        notes: notes.trim() || undefined,
      });
      setNotes('');
      setMessage({ type: 'ok', text: 'Shift kasir berhasil dibuka! Selamat bertugas.' });
      await loadData();
    } catch (err: unknown) {
      setMessage({
        type: 'err',
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal membuka shift',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await api.post('/shifts/close', {
        actual_cash: Number(actualCash || 0),
        notes: notes.trim() || undefined,
      });
      const closed = res.data.data as ShiftRecord;
      setNotes('');
      setMessage({
        type: 'ok',
        text: `Shift berhasil ditutup. Selisih kas: ${formatRupiah(closed.cash_difference || 0)}`,
      });
      await loadData();
    } catch (err: unknown) {
      setMessage({
        type: 'err',
        text:
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal menutup shift',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Active Shift / Open Shift Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        {loading ? (
          <div className="text-slate-400 text-sm">Memuat status shift...</div>
        ) : currentShift ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  SHIFT AKTIF
                </span>
                <h2 className="text-lg font-bold text-slate-900 mt-2">
                  Dibuka pada {formatDateTime(currentShift.opened_at)}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Modal Awal Laci</div>
                <div className="text-lg font-bold text-slate-900 mt-1">
                  {formatRupiah(currentShift.opening_cash)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-xs text-emerald-700">Penjualan Tunai</div>
                <div className="text-lg font-bold text-emerald-800 mt-1">
                  {formatRupiah(currentShift.total_cash_sales)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                <div className="text-xs text-blue-700">Penjualan Non-Tunai</div>
                <div className="text-lg font-bold text-blue-800 mt-1">
                  {formatRupiah(currentShift.total_non_cash_sales)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-xs text-amber-800">Estimasi Uang di Laci</div>
                <div className="text-lg font-bold text-amber-900 mt-1">
                  {formatRupiah(currentShift.expected_cash)}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleCloseShift}
              className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Uang Fisik Aktual di Laci (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={actualCash}
                  onChange={(e) => setActualCash(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Catatan Tutup Shift
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Keterangan selisih / serah terima..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                {submitting ? 'Menutup...' : 'Tutup Kasir & Rekap'}
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handleOpenShift} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Buka Shift Kasir</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Masukkan nominal modal awal (uang kembalian) yang ada di laci kasir sebelum memulai transaksi.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Modal Awal di Laci (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Shift pagi / sore..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                {submitting ? 'Membuka...' : 'Buka Kasir Sekarang'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Shift History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
          Riwayat Shift Kasir
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Kasir</th>
                <th className="px-4 py-3">Buka / Tutup</th>
                <th className="px-4 py-3 text-right">Modal Awal</th>
                <th className="px-4 py-3 text-right">Tunai</th>
                <th className="px-4 py-3 text-right">Non-Tunai</th>
                <th className="px-4 py-3 text-right">Fisik Laci</th>
                <th className="px-4 py-3 text-right">Selisih</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Belum ada riwayat shift.
                  </td>
                </tr>
              ) : (
                history.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.cashier_name}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <div>Buka: {formatDateTime(s.opened_at)}</div>
                      {s.closed_at && <div>Tutup: {formatDateTime(s.closed_at)}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">{formatRupiah(s.opening_cash)}</td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-700">
                      {formatRupiah(s.total_cash_sales)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-blue-700">
                      {formatRupiah(s.total_non_cash_sales)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.actual_cash !== null ? formatRupiah(s.actual_cash) : '-'}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold ${
                        (s.cash_difference || 0) < 0
                          ? 'text-rose-600'
                          : (s.cash_difference || 0) > 0
                            ? 'text-emerald-600'
                            : 'text-slate-600'
                      }`}
                    >
                      {s.cash_difference !== null ? formatRupiah(s.cash_difference) : '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                          s.status === 'open'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {s.status}
                      </span>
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
