import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, AlertCircle } from 'lucide-react';

interface CameraScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  open,
  onClose,
  onScan,
}) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    const elementId = 'pos-camera-reader';
    let mounted = true;
    setError('');

    const startScanner = async () => {
      try {
        const html5QrCode = new Html5Qrcode(elementId);
        scannerRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 260, height: 150 },
          },
          (decodedText) => {
            const now = Date.now();
            // Cooldown 1.2 detik agar tidak double scan terlalu cepat
            if (
              decodedText === lastScanRef.current.code &&
              now - lastScanRef.current.time < 1200
            ) {
              return;
            }
            lastScanRef.current = { code: decodedText, time: now };
            onScan(decodedText);
          },
          () => {}
        );
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? `Tidak dapat mengakses kamera: ${err.message}`
              : 'Kamera tidak tersedia atau izin kamera ditolak.'
          );
        }
      }
    };

    const timer = setTimeout(startScanner, 150);

    return () => {
      mounted = false;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .then(() => instance.clear())
          .catch(() => {});
      }
    };
  }, [open, onScan]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Camera className="w-5 h-5 text-emerald-600" />
            <span>Kamera Barcode Scanner</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="p-5">
          {error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold mb-1">Kamera Tidak Aktif</div>
                <div>{error}</div>
              </div>
            </div>
          ) : (
            <>
              <div
                id="pos-camera-reader"
                className="w-full rounded-xl overflow-hidden bg-slate-950 min-h-[260px]"
              />
              <p className="text-xs text-slate-500 text-center mt-3">
                Arahkan barcode produk ke kotak kamera. Produk akan otomatis ditambahkan ke keranjang.
              </p>
            </>
          )}

          <button
            onClick={onClose}
            className="mt-4 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
          >
            Tutup Kamera (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};
