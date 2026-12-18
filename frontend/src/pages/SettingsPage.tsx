import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api } from '../api/client';
import { StoreSettings } from '../types';

export const SettingsPage: React.FC = () => {
  const [form, setForm] = useState({
    store_name: '',
    address: '',
    phone: '',
    receipt_footer: '',
    default_tax_enabled: false,
    default_tax_rate: 11,
    paper_size: '58mm' as '58mm' | '80mm',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/settings').then((res) => {
      const s = res.data.data as StoreSettings;
      if (s) {
        setForm({
          store_name: s.store_name,
          address: s.address,
          phone: s.phone,
          receipt_footer: s.receipt_footer,
          default_tax_enabled: Number(s.default_tax_enabled) === 1,
          default_tax_rate: Number(s.default_tax_rate),
          paper_size: s.paper_size,
        });
      }
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    await api.put('/settings', form);
    setSaved(true);
  };

  return (
    <div className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6">
      <h2 className="text-lg font-bold text-slate-900 mb-5">Pengaturan Toko & Struk Thermal</h2>
      {saved && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          Pengaturan toko berhasil disimpan.
        </div>
      )}
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Toko</label>
          <input
            required
            value={form.store_name}
            onChange={(e) => setForm({ ...form, store_name: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Toko</label>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">No. Telepon / WA</label>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Pesan Penutup Struk
          </label>
          <textarea
            rows={2}
            value={form.receipt_footer}
            onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Ukuran Kertas Printer Thermal
            </label>
            <select
              value={form.paper_size}
              onChange={(e) => setForm({ ...form, paper_size: e.target.value as '58mm' | '80mm' })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="58mm">58mm (Mini Thermal)</option>
              <option value="80mm">80mm (Standard Thermal)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tarif Pajak / PPN (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={form.default_tax_rate}
              onChange={(e) => setForm({ ...form, default_tax_rate: Number(e.target.value) })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.default_tax_enabled}
            onChange={(e) => setForm({ ...form, default_tax_enabled: e.target.checked })}
            className="w-4 h-4 rounded text-emerald-600"
          />
          Aktifkan PPN secara otomatis di halaman kasir
        </label>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Simpan Pengaturan
        </button>
      </form>
    </div>
  );
};
