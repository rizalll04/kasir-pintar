import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Camera,
  PlusCircle,
  PauseCircle,
  Clock,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  CreditCard,
  Package,
  Percent,
  CheckCircle2,
  X,
} from 'lucide-react';
import { api, formatRupiah } from '../api/client';
import {
  CartItem,
  Category,
  DiscountType,
  HeldCart,
  PaymentMethod,
  Product,
  StoreSettings,
  TransactionRecord,
} from '../types';
import { useBeepSound } from '../hooks/useBeepSound';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { CameraScannerModal } from '../components/pos/CameraScannerModal';
import { CustomItemModal } from '../components/pos/CustomItemModal';
import { HoldCartModal } from '../components/pos/HoldCartModal';
import { PaymentModal } from '../components/pos/PaymentModal';
import { ThermalReceiptModal } from '../components/receipt/ThermalReceiptModal';

function calcDiscountAmount(base: number, type: DiscountType, value: number): number {
  if (type === 'fixed') return Math.min(base, Math.max(0, value));
  if (type === 'percent') return Math.min(base, Math.round((base * Math.min(100, Math.max(0, value))) / 100));
  return 0;
}

export const PosPage: React.FC = () => {
  const { playBeep } = useBeepSound();
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  // Catalog state
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [totalDiscountType, setTotalDiscountType] = useState<DiscountType>('none');
  const [totalDiscountValue, setTotalDiscountValue] = useState<number>(0);
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRate, setTaxRate] = useState(11);

  // Held carts
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);

  // Modals & notifications
  const [cameraOpen, setCameraOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [lastTransaction, setLastTransaction] = useState<TransactionRecord | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadInitialData = useCallback(async () => {
    const [pRes, cRes, sRes, hRes] = await Promise.all([
      api.get('/products'),
      api.get('/categories'),
      api.get('/settings'),
      api.get('/held-carts'),
    ]);
    setProducts(pRes.data.data || []);
    setCategories(cRes.data.data || []);
    setHeldCarts(hRes.data.data || []);
    const settings = sRes.data.data as StoreSettings | null;
    if (settings) {
      setTaxEnabled(Number(settings.default_tax_enabled) === 1);
      setTaxRate(Number(settings.default_tax_rate || 11));
    }
  }, []);

  useEffect(() => {
    loadInitialData();
    scanInputRef.current?.focus();
  }, [loadInitialData]);

  // Add DB product to cart
  const addProductToCart = useCallback(
    (product: Product) => {
      if (product.stock <= 0) {
        playBeep('error');
        showToast('err', `Stok "${product.name}" habis!`);
        return;
      }

      setCart((prev) => {
        const existing = prev.find((i) => !i.is_custom_item && i.product_id === product.id);
        if (existing) {
          if (existing.qty + 1 > product.stock) {
            playBeep('error');
            showToast('err', `Maksimal stok "${product.name}" adalah ${product.stock} ${product.unit}.`);
            return prev;
          }
          playBeep('success');
          return prev.map((i) => (i.key === existing.key ? { ...i, qty: i.qty + 1 } : i));
        }

        playBeep('success');
        return [
          ...prev,
          {
            key: `prod-${product.id}`,
            product_id: product.id,
            is_custom_item: false,
            item_name: product.name,
            sku: product.sku,
            unit: product.unit,
            unit_price: Number(product.sell_price),
            cost_price: Number(product.cost_price),
            stock_max: Number(product.stock),
            qty: 1,
            discount_type: 'none',
            discount_value: 0,
          },
        ];
      });
    },
    [playBeep, showToast]
  );

  // Handle Barcode Scan (USB HID / Enter / Camera)
  const handleBarcodeScan = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      // Fast lookup in loaded products first
      const localMatch = products.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) ||
          p.sku.toLowerCase() === code.toLowerCase()
      );
      if (localMatch) {
        addProductToCart(localMatch);
        showToast('ok', `+1 ${localMatch.name}`);
        return;
      }

      // Fallback API lookup
      try {
        const res = await api.get(`/products/barcode/${encodeURIComponent(code)}`);
        const found = res.data.data as Product;
        addProductToCart(found);
        showToast('ok', `+1 ${found.name}`);
      } catch {
        playBeep('error');
        showToast('err', `Barcode "${code}" tidak ditemukan.`);
      }
    },
    [products, addProductToCart, playBeep, showToast]
  );

  // Global USB/Bluetooth HID scanner
  const anyModalOpen = cameraOpen || customModalOpen || holdModalOpen || paymentOpen;
  useBarcodeScanner(handleBarcodeScan, !anyModalOpen);

  // Keyboard shortcuts: F2, F8, Esc
  useKeyboardShortcuts({
    onF2: () => {
      scanInputRef.current?.focus();
      scanInputRef.current?.select();
    },
    onF8: () => {
      if (cart.length > 0 && !anyModalOpen) {
        setCheckoutError('');
        setPaymentOpen(true);
      }
    },
    onEscape: () => {
      setCameraOpen(false);
      setCustomModalOpen(false);
      setHoldModalOpen(false);
      setPaymentOpen(false);
      setShowDropdown(false);
      setLastTransaction(null);
    },
  });

  // Add custom manual item
  const handleAddCustomItem = (item: { name: string; price: number; qty: number; unit: string }) => {
    playBeep('success');
    setCart((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${Math.random()}`,
        product_id: null,
        is_custom_item: true,
        item_name: item.name,
        unit: item.unit,
        unit_price: item.price,
        cost_price: 0,
        qty: item.qty,
        discount_type: 'none',
        discount_value: 0,
      },
    ]);
    showToast('ok', `Item kustom "${item.name}" ditambahkan`);
  };

  // Cart item updates
  const updateItemQty = (key: string, nextQty: number) => {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          if (nextQty <= 0) return null;
          if (!it.is_custom_item && it.stock_max !== undefined && nextQty > it.stock_max) {
            showToast('err', `Stok "${it.item_name}" maksimal ${it.stock_max} ${it.unit}`);
            return { ...it, qty: it.stock_max };
          }
          return { ...it, qty: nextQty };
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const updateItemDiscount = (key: string, type: DiscountType, value: number) => {
    setCart((prev) =>
      prev.map((it) => (it.key === key ? { ...it, discount_type: type, discount_value: value } : it))
    );
  };

  const removeItem = (key: string) => {
    setCart((prev) => prev.filter((it) => it.key !== key));
  };

  // Calculations
  const summary = useMemo(() => {
    let subtotal = 0;
    for (const it of cart) {
      const gross = it.unit_price * it.qty;
      const disc = calcDiscountAmount(gross, it.discount_type, it.discount_value);
      subtotal += Math.max(0, gross - disc);
    }
    const totalDiscount = calcDiscountAmount(subtotal, totalDiscountType, totalDiscountValue);
    const afterDiscount = Math.max(0, subtotal - totalDiscount);
    const taxAmount = taxEnabled ? Math.round((afterDiscount * taxRate) / 100) : 0;
    const grandTotal = afterDiscount + taxAmount;
    return { subtotal, totalDiscount, taxAmount, grandTotal };
  }, [cart, totalDiscountType, totalDiscountValue, taxEnabled, taxRate]);

  // Filtered products for visual grid & live autocomplete
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory && p.category_id !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.category_name && p.category_name.toLowerCase().includes(q))
      );
    });
  }, [products, selectedCategory, searchQuery]);

  // Handle Enter on scan/search box
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      e.preventDefault();
      handleBarcodeScan(searchQuery.trim());
      setSearchQuery('');
      setShowDropdown(false);
    }
  };

  // Hold / Parkir Transaksi
  const handleHoldCart = async () => {
    if (cart.length === 0) return;
    const label = prompt('Masukkan nama/label antrean (misal: Pembeli Baju Biru):', `Antrean #${heldCarts.length + 1}`);
    if (!label) return;
    await api.post('/held-carts', {
      label: label.trim(),
      cart_payload: {
        items: cart,
        discount_type: totalDiscountType,
        discount_value: totalDiscountValue,
        tax_enabled: taxEnabled,
        tax_rate: taxRate,
      },
    });
    setCart([]);
    setTotalDiscountType('none');
    setTotalDiscountValue(0);
    const hRes = await api.get('/held-carts');
    setHeldCarts(hRes.data.data || []);
    showToast('ok', `Transaksi "${label}" diparkir.`);
  };

  const handleResumeHeld = async (held: HeldCart) => {
    setCart(held.cart_payload.items || []);
    setTotalDiscountType(held.cart_payload.discount_type || 'none');
    setTotalDiscountValue(held.cart_payload.discount_value || 0);
    setTaxEnabled(!!held.cart_payload.tax_enabled);
    setTaxRate(Number(held.cart_payload.tax_rate || 11));
    await api.delete(`/held-carts/${held.id}`);
    setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
    setHoldModalOpen(false);
    showToast('ok', `Transaksi "${held.label}" dipanggil kembali.`);
  };

  const handleDeleteHeld = async (id: number) => {
    await api.delete(`/held-carts/${id}`);
    setHeldCarts((prev) => prev.filter((h) => h.id !== id));
  };

  // Confirm Payment Checkout
  const handleConfirmPayment = async (payload: {
    payment_method: PaymentMethod;
    amount_paid: number;
    notes?: string;
  }) => {
    setCheckoutSubmitting(true);
    setCheckoutError('');
    try {
      const res = await api.post('/transactions', {
        items: cart.map((it) => ({
          product_id: it.product_id,
          is_custom_item: it.is_custom_item,
          item_name: it.item_name,
          unit_price: it.unit_price,
          cost_price: it.cost_price,
          qty: it.qty,
          discount_type: it.discount_type,
          discount_value: it.discount_value,
        })),
        discount_type: totalDiscountType,
        discount_value: totalDiscountValue,
        tax_enabled: taxEnabled,
        tax_rate: taxRate,
        payment_method: payload.payment_method,
        amount_paid: payload.amount_paid,
        notes: payload.notes,
      });

      const tx = res.data.data as TransactionRecord;
      playBeep('success');
      setPaymentOpen(false);
      setCart([]);
      setTotalDiscountType('none');
      setTotalDiscountValue(0);
      setLastTransaction(tx);

      // Refresh product stock
      const pRes = await api.get('/products');
      setProducts(pRes.data.data || []);
      scanInputRef.current?.focus();
    } catch (err: unknown) {
      playBeep('error');
      setCheckoutError(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Gagal memproses transaksi'
      );
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-6.5rem)] min-h-[600px]">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-lg text-sm font-semibold text-white ${
            toast.type === 'ok' ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* LEFT SIDE: Scan, Live Search & Visual Product Catalog */}
      <div className="flex-1 flex flex-col min-w-0 bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {/* Top Scan & Action Bar */}
        <div className="p-3.5 border-b border-slate-200 space-y-3 bg-slate-50/70">
          <div className="flex flex-wrap gap-2">
            {/* Scan / Live Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={scanInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan barcode + Enter atau cari produk... [F2]"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              {/* Live Search Autocomplete Dropdown */}
              {showDropdown && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-slate-200 shadow-xl z-30 max-h-64 overflow-y-auto">
                  {filteredProducts.slice(0, 8).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        addProductToCart(p);
                        setSearchQuery('');
                        setShowDropdown(false);
                        scanInputRef.current?.focus();
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50 flex items-center justify-between border-b border-slate-100 last:border-0 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 text-sm truncate">{p.name}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {p.sku} {p.barcode ? `· ${p.barcode}` : ''} · Stok: {p.stock} {p.unit}
                        </div>
                      </div>
                      <span className="font-bold text-emerald-700 text-sm ml-2 shrink-0">
                        {formatRupiah(p.sell_price)}
                      </span>
                    </button>
                  ))}
                  {filteredProducts.length === 0 && (
                    <div className="px-4 py-3 text-xs text-slate-400 text-center">
                      Produk tidak ditemukan. Gunakan tombol "Item Manual".
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              title="Aktifkan Kamera Barcode Scanner"
            >
              <Camera className="w-4 h-4" />
              <span className="hidden sm:inline">Kamera</span>
            </button>

            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Item Manual</span>
            </button>

            <button
              type="button"
              onClick={() => setHoldModalOpen(true)}
              className="relative flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">Parkir</span>
              {heldCarts.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                  {heldCarts.length}
                </span>
              )}
            </button>
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                selectedCategory === null
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Semua Produk
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedCategory === c.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Product Grid */}
        <div
          className="flex-1 p-3.5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 content-start"
          onClick={() => setShowDropdown(false)}
        >
          {filteredProducts.map((p) => {
            const outOfStock = p.stock <= 0;
            return (
              <button
                key={p.id}
                type="button"
                disabled={outOfStock}
                onClick={() => addProductToCart(p)}
                className={`text-left rounded-xl border p-3 transition-all flex flex-col justify-between ${
                  outOfStock
                    ? 'border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed'
                    : 'border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md active:scale-[0.98] cursor-pointer'
                }`}
              >
                <div>
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-full h-24 object-cover rounded-lg mb-2.5 bg-slate-100"
                    />
                  ) : (
                    <div className="w-full h-20 rounded-lg mb-2.5 bg-slate-100 flex items-center justify-center text-slate-300">
                      <Package className="w-8 h-8" />
                    </div>
                  )}
                  <div className="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-2 leading-snug">
                    {p.name}
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-end justify-between gap-1">
                  <div className="font-bold text-emerald-700 text-sm">
                    {formatRupiah(p.sell_price)}
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      p.stock <= p.min_stock
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    Stok {p.stock}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT SIDE: Cart & Checkout Panel */}
      <div className="w-full lg:w-[410px] xl:w-[440px] flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shrink-0">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShoppingBag className="w-5 h-5 text-emerald-600" />
            <span>Keranjang ({cart.reduce((s, i) => s + i.qty, 0)})</span>
          </div>
          <div className="flex items-center gap-1.5">
            {cart.length > 0 && (
              <>
                <button
                  onClick={handleHoldCart}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold cursor-pointer"
                  title="Parkir sementara transaksi ini"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  Hold
                </button>
                <button
                  onClick={() => setCart([])}
                  className="px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                >
                  Kosongkan
                </button>
              </>
            )}
          </div>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm py-12">
              <ShoppingBag className="w-10 h-10 mb-2 opacity-30" />
              <p>Keranjang masih kosong</p>
              <p className="text-xs mt-1">Scan barcode atau klik produk di sebelah kiri</p>
            </div>
          ) : (
            cart.map((item) => {
              const gross = item.unit_price * item.qty;
              const disc = calcDiscountAmount(gross, item.discount_type, item.discount_value);
              const lineTotal = Math.max(0, gross - disc);
              return (
                <div
                  key={item.key}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 text-sm leading-tight truncate">
                        {item.item_name}
                        {item.is_custom_item && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px]">
                            Manual
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatRupiah(item.unit_price)} / {item.unit}
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(item.key)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {/* Qty Controls */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateItemQty(item.key, item.qty - 1)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={item.qty}
                        onChange={(e) => updateItemQty(item.key, Number(e.target.value))}
                        className="w-12 text-center py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                      />
                      <button
                        onClick={() => updateItemQty(item.key, item.qty + 1)}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Per-item Discount */}
                    <div className="flex items-center gap-1">
                      <select
                        value={item.discount_type}
                        onChange={(e) =>
                          updateItemDiscount(
                            item.key,
                            e.target.value as DiscountType,
                            e.target.value === 'none' ? 0 : item.discount_value
                          )
                        }
                        className="text-[11px] px-1.5 py-1 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="none">No Disc</option>
                        <option value="percent">Disc %</option>
                        <option value="fixed">Disc Rp</option>
                      </select>
                      {item.discount_type !== 'none' && (
                        <input
                          type="number"
                          min={0}
                          value={item.discount_value}
                          onChange={(e) =>
                            updateItemDiscount(item.key, item.discount_type, Number(e.target.value))
                          }
                          className="w-16 px-1.5 py-1 rounded-lg border border-slate-300 bg-white text-xs text-right"
                        />
                      )}
                    </div>

                    <div className="font-bold text-slate-900 text-sm text-right shrink-0">
                      {formatRupiah(lineTotal)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Summary & Checkout Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
          {/* Total Discount & PPN Controls */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2 py-1.5">
              <Percent className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={totalDiscountType}
                onChange={(e) => {
                  const next = e.target.value as DiscountType;
                  setTotalDiscountType(next);
                  if (next === 'none') setTotalDiscountValue(0);
                }}
                className="text-xs bg-transparent focus:outline-none font-medium text-slate-700"
              >
                <option value="none">Diskon Total</option>
                <option value="percent">Diskon %</option>
                <option value="fixed">Diskon Rp</option>
              </select>
              {totalDiscountType !== 'none' && (
                <input
                  type="number"
                  min={0}
                  value={totalDiscountValue}
                  onChange={(e) => setTotalDiscountValue(Number(e.target.value))}
                  className="w-full text-right text-xs font-bold focus:outline-none"
                />
              )}
            </div>

            <label className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <span>PPN ({taxRate}%)</span>
              <input
                type="checkbox"
                checked={taxEnabled}
                onChange={(e) => setTaxEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600"
              />
            </label>
          </div>

          <div className="space-y-1 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium">{formatRupiah(summary.subtotal)}</span>
            </div>
            {summary.totalDiscount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Diskon Transaksi</span>
                <span>-{formatRupiah(summary.totalDiscount)}</span>
              </div>
            )}
            {taxEnabled && (
              <div className="flex justify-between">
                <span>PPN ({taxRate}%)</span>
                <span>{formatRupiah(summary.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
              <span>TOTAL BAYAR</span>
              <span className="text-emerald-700">{formatRupiah(summary.grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              setCheckoutError('');
              setPaymentOpen(true);
            }}
            className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <CreditCard className="w-5 h-5" />
            <span>Bayar Sekarang [F8]</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <CameraScannerModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onScan={handleBarcodeScan}
      />

      <CustomItemModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onAdd={handleAddCustomItem}
      />

      <HoldCartModal
        open={holdModalOpen}
        heldCarts={heldCarts}
        onClose={() => setHoldModalOpen(false)}
        onResume={handleResumeHeld}
        onDelete={handleDeleteHeld}
      />

      <PaymentModal
        open={paymentOpen}
        grandTotal={summary.grandTotal}
        submitting={checkoutSubmitting}
        error={checkoutError}
        onClose={() => setPaymentOpen(false)}
        onConfirm={handleConfirmPayment}
      />

      {/* Thermal Receipt 58mm/80mm + PDF + WhatsApp Modal */}
      <ThermalReceiptModal
        transaction={lastTransaction}
        onClose={() => {
          setLastTransaction(null);
          scanInputRef.current?.focus();
        }}
      />
    </div>
  );
};
