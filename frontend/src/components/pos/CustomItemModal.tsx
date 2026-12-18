import React, { useState } from 'react';
import { PlusCircle, X } from 'lucide-react';

interface CustomItemModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (item: { name: string; price: number; qty: number; unit: string }) => void;
}

export const CustomItemModal: React.FC<CustomItemModalProps> = ({ open, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('pcs');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numQty = Number(qty);
    if (!name.trim() || numPrice < 0 || numQty <= 0) return;

    onAdd({
      name: name.trim(),
      price: numPrice,
      qty: numQty,
      unit: unit.trim() || 'pcs',
    });
    setName('');
    setPrice('');
    setQty('1');
    setUnit('pcs');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-lg">
            <PlusCircle className="w-5 h-5 text-emerald-600" />
            <span>Tambah Item Manual / Kustom</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <p className="text-xs text-slate-500 mb-4">
          Gunakan fitur ini untuk barang/jasa yang belum terdaftar di database produk.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Barang / Jasa *
            </label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Jasa Bungkus Kado / Kantong Belanja"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Harga Satuan (Rp) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="5000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah *</label>
              <input
                type="number"
                required
                min={0.01}
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Satuan</label>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="pcs / paket / kg"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="pt-2 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              Masuk Keranjang
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
