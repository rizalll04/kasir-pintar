import React, { useEffect, useState, useCallback } from 'react';
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, RefreshCw, Plus } from 'lucide-react';
import { api, formatDateTime } from '../api/client';
import { Product, StockMovement } from '../types';

export const InventoryPage: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [form, setForm] = useState({
    product_id: '',
    type: 'in' as 'in' | 'out' | 'adjustment',
    qty: 1,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAll = useCallback(async () => {
    const [pRes, lRes, mRes] = await Promise.all([
      api.get('/products'),
      api.get('/inventory/low-stock'),
      api.get('/inventory/movements'),
    ]);
    setProducts(pRes.data.data || []);
    setLowStock(lRes.data.data || []);
    setMovements(mRes.data.data || []);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.product_id) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await api.post('/inventory/adjust', {
        product_id: Number(form.product_id),
        type: form.type,
        qty: Number(form.qty),
        notes: form.notes || undefined,
      });
      setMessage({ type: 'ok', text: 'Penyesuaian stok berhasil dicatat.' });
      setForm({ product_id: '', type: 'in', qty: 1, notes: '' });
      loadAll();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui stok';
      setMessage({ type: 'err', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Low Stock Alert Banner */}
      {lowStock.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 font-bold text-amber-900 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <span>Peringatan Stok Menipis ({lowStock.length} Produk)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {lowStock.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-amber-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 text-sm truncate">{item.name}</div>
                  <div className="text-xs text-slate-500">{item.sku}</div>
                </div>
                <span className="ml-2 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold shrink-0">
                  Sisa {item.stock} {item.unit}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stock Opname / Adjustment Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="font-bold text-slate-900 text-base mb-4">
          Stock Opname & Mutasi Stok (Masuk / Keluar / Penyesuaian)
        </h2>

        {message && (
          <div
            className={`mb-4 p-3 rounded-xl text-sm ${
              message.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-700'
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleAdjust} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Produk</label>
            <select
              required
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">-- Pilih Produk --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stok: {p.stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Mutasi</label>
            <select
              value={form.type}
              onChange={(e) =>
                setForm({ ...form, type: e.target.value as 'in' | 'out' | 'adjustment' })
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="in">Stok Masuk (+)</option>
              <option value="out">Stok Keluar (-)</option>
              <option value="adjustment">Opname (Set Stok Fisik)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {form.type === 'adjustment' ? 'Stok Fisik Aktual' : 'Jumlah'}
            </label>
            <input
              type="number"
              min={form.type === 'adjustment' ? 0 : 0.01}
              step="any"
              required
              value={form.qty}
              onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Restock supplier / barang rusak..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan
            </button>
          </div>
        </form>
      </div>

      {/* Stock Movement History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
          Riwayat Mutasi Stok Terbaru
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3 text-right">Perubahan</th>
                <th className="px-4 py-3 text-right">Stok Akhir</th>
                <th className="px-4 py-3">Petugas</th>
                <th className="px-4 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {formatDateTime(m.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{m.product_name}</div>
                    <div className="text-xs text-slate-400 font-mono">{m.sku}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 uppercase">
                      {m.type === 'in' && <ArrowDownCircle className="w-3.5 h-3.5 text-emerald-600" />}
                      {(m.type === 'out' || m.type === 'sale') && (
                        <ArrowUpCircle className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      {m.type === 'adjustment' && <RefreshCw className="w-3.5 h-3.5 text-blue-600" />}
                      {m.type}
                    </span>
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      m.qty_change >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {m.qty_change >= 0 ? `+${m.qty_change}` : m.qty_change} {m.unit}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-800">
                    {m.stock_after} {m.unit}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{m.user_name}</td>
                  <td className="px-4 py-3 text-slate-500 text-xs">{m.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
