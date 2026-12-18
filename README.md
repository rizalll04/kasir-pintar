# 🛒 KasirPro POS — Aplikasi Kasir Web Retail & UMKM

Aplikasi Point of Sale (POS) berbasis web yang modern, cepat, responsif (monitor kasir & tablet), dan siap pakai untuk operasional toko retail maupun UMKM.

## ✨ Fitur Utama

### 1. Halaman Kasir (POS) — Hybrid Input
- **Barcode Scanner USB/Bluetooth (HID Mode):** Auto-focus & deteksi scan cepat + `Enter`, otomatis tambah qty +1 dengan efek suara *beep*.
- **Kamera Barcode Scanner:** Scan langsung via kamera laptop/HP/tablet menggunakan `html5-qrcode`.
- **Input Manual & Katalog Visual:** Live search autocomplete (nama/SKU/barcode/kategori), grid produk dengan filter kategori, serta **Tambah Item Manual/Kustom** untuk barang yang belum terdaftar.
- **Manajemen Keranjang:** Ubah qty (`+/-` atau ketik), diskon per item & diskon total (`Rp` / `%`), toggle PPN opsional, **Hold / Parkir Transaksi**, dan shortcut keyboard (`F2` fokus cari, `F8` bayar, `Esc` tutup modal).

### 2. Pembayaran & Struk
- **Multi-Metode Pembayaran:** Tunai (Cash), QRIS, Transfer Bank, E-Wallet, dan Debit/Kredit.
- **Kalkulator Kembalian:** Pecahan cepat (Uang Pas, 20rb, 50rb, 100rb) dan validasi uang kurang.
- **Cetak Struk Thermal:** Layout khusus printer thermal **58mm** & **80mm** (`@media print`).
- **Struk Digital:** Download struk PDF ukuran thermal & bagikan ringkasan struk via **WhatsApp**.

### 3. Produk, Barcode Generator & Inventori
- CRUD Produk & Kategori lengkap (HPP, Harga Jual, Stok, Satuan, Upload Gambar).
- **Barcode Generator (EAN-13):** Generate barcode otomatis, download SVG, dan cetak label harga.
- **Kontrol Stok Otomatis:** Potong stok ACID saat transaksi, anti stok minus, **Low Stock Alert**, serta **Stock Opname / Adjustment** (riwayat stok masuk, keluar, dan penyesuaian).

### 4. RBAC, Shift Kasir & Laporan
- **Role-Based Access Control:** Admin/Owner (akses penuh) & Kasir (POS, shift, riwayat transaksi miliknya).
- **Manajemen Shift:** Buka kasir (modal awal laci) & tutup kasir (rekap tunai vs non-tunai + selisih kas).
- **Dashboard & Export:** Ringkasan omzet, estimasi laba kotor (Harga Jual - HPP), grafik 7/30 hari, produk terlaris, filter laporan, dan export ke **Excel (`.xlsx`)**, **CSV**, dan **PDF**.

## 🛠️ Tech Stack
- **Backend:** Node.js, Express.js, TypeScript, Zod, JWT, bcryptjs, ExcelJS, PDFKit
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Recharts, html5-qrcode, JsBarcode, jsPDF
- **Database:** PostgreSQL (siap online via Supabase / Neon / Railway / Render) dengan fallback SQLite lokal otomatis

## 🚀 Cara Menjalankan Lokal

### 1. Clone & Install Dependensi
```bash
git clone https://github.com/USERNAME/REPO-NAME.git
cd REPO-NAME

cd backend && npm install
cd ../frontend && npm install
```

### 2. Konfigurasi Environment (`backend/.env`)
Salin `backend/.env.example` menjadi `backend/.env`:
```env
PORT=4000
JWT_SECRET=ganti-dengan-secret-key-anda
JWT_EXPIRES_IN=12h
CORS_ORIGIN=http://localhost:5173

# Kosongkan untuk mode SQLite lokal, atau isi URL PostgreSQL online (Supabase/Neon/Railway):
DATABASE_URL=
```

### 3. Jalankan Aplikasi
```bash
# Terminal 1 (Backend - http://localhost:4000)
cd backend
npm run dev

# Terminal 2 (Frontend - http://localhost:5173)
cd frontend
npm run dev
```

## 🔐 Akun Demo Default
| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin / Owner** | `admin` | `admin123` |
| **Kasir** | `kasir` | `kasir123` |

## ⌨️ Keyboard Shortcuts (Halaman POS)
- `F2` — Fokus ke kolom scan barcode / pencarian produk
- `F8` — Buka modal pembayaran
- `Esc` — Tutup modal aktif
