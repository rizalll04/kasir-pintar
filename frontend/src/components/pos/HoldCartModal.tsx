import React from 'react';
import { Clock, RotateCcw, Trash2, X } from 'lucide-react';
import { HeldCart } from '../../types';
import { formatDateTime, formatRupiah } from '../../api/client';

interface HoldCartModalProps {
  open: boolean;
  heldCarts: HeldCart[];
  onClose: () => void;
  onResume: (held: HeldCart) => void;
  onDelete: (id: number) => void;
}

export const HoldCartModal: React.FC<HoldCartModalProps> = ({
  open,
  heldCarts,
  onClose,
  onResume,
  onDelete,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Clock className="w-5 h-5 text-amber-600" />
            <span>Transaksi Diparkir ({heldCarts.length})</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {heldCarts.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">
              Belum ada transaksi yang diparkir.
            </div>
          ) : (
            heldCarts.map((h) => {
              const items = h.cart_payload?.items || [];
              const estTotal = items.reduce((acc, it) => acc + it.unit_price * it.qty, 0);
              return (
                <div
                  key={h.id}
                  className="border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-3 hover:border-emerald-300 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{h.label}</div>
                    <div className="text-xs text-slate-500">
                      {items.length} item · Estimasi {formatRupiah(estTotal)}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateTime(h.created_at)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onResume(h)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Panggil
                    </button>
                    <button
                      onClick={() => onDelete(h.id)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
