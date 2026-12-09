# Khisan · Restaurant & POS

Prototype sistem kasir, stok bahan baku, HPP, akuntansi dan laporan untuk Resto Khisan.
Dibangun dengan Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS v4, Zustand dan motion.

## Menjalankan

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm run build      # build produksi
npm start          # jalankan hasil build
npm test           # unit test lib/domain (Vitest)
```

## Akun bawaan

| Username | Password      | Role           | Akses                                  |
|----------|---------------|----------------|----------------------------------------|
| `admin`  | `Khisan#2026` | Admin / Master | Semua halaman                          |
| `kasir`  | `Kasir#2026`  | Kasir          | Hanya Kasir (POS) dan Profil Saya      |

Akun dibuat otomatis saat aplikasi pertama kali dibuka di browser. Password disimpan sebagai hash SHA-256 dengan salt. Ganti password lewat **Profil Saya** setelah login pertama.

## Data contoh

Buka **Master & Admin → Panel admin → Isi data contoh** untuk mengisi bahan baku, menu dengan resep, meja, karyawan, barang titipan, sekitar 60 transaksi dan catatan biaya. Data contoh hanya terisi bila koleksi masih kosong.

## Penyimpanan data

Semua data tersimpan di `localStorage` browser yang sedang dipakai. Tidak ada server atau database.

- Data tidak berpindah antar perangkat atau antar browser.
- Menghapus data situs di browser akan menghapus seluruh data aplikasi. Gunakan **Backup data** (file JSON) secara berkala.
- Perubahan di satu tab ikut tersinkron ke tab lain pada browser yang sama.
- Bila kuota penyimpanan penuh, aplikasi menampilkan peringatan dan perubahan terakhir tidak tersimpan.

Kunci yang dipakai:

| Kunci                  | Isi                                   |
|------------------------|---------------------------------------|
| `khisan.users`         | Akun pengguna                         |
| `khisan.session`       | Sesi login aktif                      |
| `khisan.prefs`         | Preferensi tema                       |
| `khisan.categories`    | Kategori produk                       |
| `khisan.paymentMethods`| Metode pembayaran                     |
| `khisan.stocks`        | Bahan baku                            |
| `khisan.menus`         | Menu dan resep                        |
| `khisan.tables`        | Meja dan reservasi                    |
| `khisan.staff`         | Karyawan                              |
| `khisan.attendance`    | Absensi                               |
| `khisan.consignmentItems`  | Barang titipan Hannan                 |
| `khisan.consignmentPayouts`   | Setoran ke Hannan                     |
| `khisan.salesHistory`   | Transaksi (maks. 500 terbaru)         |
| `khisan.stockMutations`   | Mutasi stok                           |
| `khisan.accountingEntries`   | Catatan kas masuk dan biaya keluar    |
| `khisan.activityLogs`  | Log aktivitas (maks. 500 terbaru)     |

## Struktur

```
app/(auth)/login          Halaman masuk
app/(app)/...             Halaman setelah login (dijaga AppShell)
components/ui             Komponen dasar: Button, Field, Dialog/Sheet, DataTable, Toast
components/shell          Sidebar, navigasi mobile, guard role
lib/domain                Logika murni dan teruji: HPP, keranjang, checkout, titipan, akuntansi, ekspor
lib/stores                Zustand persist per koleksi
lib/repo                  Operasi yang menulis ke store dan mencatat log aktivitas
```

## Catatan

- Ekspor Excel menghasilkan file `.xls` (tabel HTML) yang dapat dibuka di Excel, LibreOffice dan Google Sheets.
- Struk dicetak untuk kertas thermal 58 mm melalui dialog cetak browser.
- Tema terang, gelap atau mengikuti sistem dapat diatur di Profil Saya.
