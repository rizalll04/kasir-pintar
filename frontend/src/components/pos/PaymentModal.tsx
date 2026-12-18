import React, { useEffect, useState } from 'react';
import {
  Banknote,
  QrCode,
  Building2,
  Wallet,
  CreditCard,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { PaymentMethod } from '../../types';
import { formatRupiah } from '../../api/client';

interface PaymentModalProps {
  open: boolean;
  grandTotal: number;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: (payload: {
    payment_method: PaymentMethod;
    amount_paid: number;
    notes?: string;
  }) => void;
}

const METHODS: Array<{ id: PaymentMethod; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'cash', label: 'Tunai (Cash)', icon: Banknote },
  { id: 'qris', label: 'QRIS', icon: QrCode },
  { id: 'transfer', label: 'Transfer Bank', icon: Building2 },
  { id: 'ewallet', label: 'E-Wallet', icon: Wallet },
  { id: 'card', label: 'Debit / Kredit', icon: CreditCard },
];

export const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  grandTotal,
  submitting,
  error,
  onClose,
  onConfirm,
}) => {
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open) {
      setMethod('cash');
      setAmountPaid(String(grandTotal));
      setNotes('');
    }
  }, [open, grandTotal]);

  if (!open) return null;

  const numericPaid = method === 'cash' ? Number(amountPaid || 0) : grandTotal;
  const change = numericPaid - grandTotal;
  const isInsufficient = method === 'cash' && numericPaid < grandTotal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isInsufficient || submitting) return;
    onConfirm({
      payment_method: method,
      amount_paid: numericPaid,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden my-6">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-slate-900 text-lg">Pembayaran Transaksi</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Total Tagihan */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
            <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Total Tagihan
            </div>
            <div className="text-3xl font-extrabold text-emerald-800 mt-1">
              {formatRupiah(grandTotal)}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Metode Pembayaran */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Pilih Metode Pembayaran
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                const active = method === m.id;
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      setMethod(m.id);
                      if (m.id !== 'cash') setAmountPaid(String(grandTotal));
                    }}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kalkulator Tunai */}
          {method === 'cash' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Uang Diterima (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  autoFocus
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Pecahan Cepat */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setAmountPaid(String(grandTotal))}
                  className="py-2 px-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
                >
                  Uang Pas
                </button>
                {[20000, 50000, 100000].map((val) => (
                  <button
                    type="button"
                    key={val}
                    onClick={() => setAmountPaid(String(val))}
                    className="py-2 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    {val / 1000}rb
                  </button>
                ))}
              </div>

              {/* Kembalian */}
              <div
                className={`p-3.5 rounded-xl flex items-center justify-between ${
                  isInsufficient
                    ? 'bg-rose-50 border border-rose-200 text-rose-700'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                <span className="text-sm font-medium">
                  {isInsufficient ? 'Uang Kurang:' : 'Kembalian:'}
                </span>
                <span className="text-lg font-extrabold">
                  {formatRupiah(Math.abs(change))}
                </span>
              </div>
            </div>
          )}

          {/* Catatan opsional */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Catatan Transaksi (Opsional)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="No. referensi QRIS / Transfer atau catatan pelanggan..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              Batal (Esc)
            </button>
            <button
              type="submit"
              disabled={isInsufficient || submitting}
              className="flex-1 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              {submitting ? 'Memproses...' : 'Konfirmasi & Selesaikan Bayar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
