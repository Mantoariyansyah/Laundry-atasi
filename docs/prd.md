# PRD: Atasi Laundry

> Dokumen ini dibuat dari analisis kode repositori `Mantoariyansyah/Laundry-atasi` (frontend, branch `main`). Bagian yang berupa asumsi atau pertanyaan terbuka ditandai dengan jelas.

**Status:** Draf
**Versi:** 0.1
**Tanggal:** 26 Desember 2026

---

## 1. Ringkasan

Atasi Laundry adalah sistem manajemen operasional untuk jaringan outlet laundry multi-cabang. Aplikasi mencakup kasir POS, pelacakan produksi, pelanggan dan membership, stok per cabang, keuangan, karyawan dan payroll, serta pengaturan bisnis dalam satu aplikasi.

## 2. Latar Belakang dan Kondisi Saat Ini

Repositori saat ini adalah **frontend** yang dibangun dengan React 19, Vite, TanStack Router dan TanStack Query, Tailwind CSS v4, react-hook-form, dan Zod. Aplikasi memiliki dua antarmuka utama:

- **Owner Dashboard** (`/owner`)
- **POS Kasir** (`/pos`)

Backend belum tersedia. Seluruh data masih berasal dari `src/mocks/repository.ts`, dan perilaku ini diatur oleh variabel `VITE_USE_MOCK=true`. Setiap service sudah memiliki cabang `if (env.useMock)` dan kontrak endpoint yang jelas, sehingga backend bisa disambungkan tanpa mengubah komponen UI.

## 3. Tujuan

1. Mempercepat transaksi kasir, dari pemilihan layanan hingga pembayaran dan struk.
2. Memberi owner visibilitas atas omzet, produksi, dan stok di setiap cabang.
3. Mengurangi kebocoran stok melalui pencatatan dan persetujuan transfer antar cabang.
4. Mendorong retensi pelanggan melalui tier membership dan cashback.

## 4. Pengguna dan Peran

| Peran | Kebutuhan utama |
|---|---|
| Owner | Dashboard lintas cabang, keuangan, harga, persetujuan transfer, payroll |
| Branch Manager | Operasi satu cabang: order, stok, transfer, absensi |
| Senior Cashier | Kepala kasir: order, pembayaran, buka dan tutup shift |
| Cashier | Input order dan pembayaran di counter |

Catatan: kode saat ini membedakan dua role dasar (`owner` dan `employee`) di level sesi. Empat peran granular di `constants/access.ts` belum ditegakkan. Lihat bagian 12.

## 5. Ruang Lingkup

**Termasuk pada fase ini:**
- POS kasir dan pembayaran
- Pelacakan produksi
- Pelanggan dan membership
- Katalog layanan, resep bahan, dan harga per cabang
- Stok per cabang dan transfer antar cabang
- Keuangan dan laporan
- Karyawan, absensi, dan payroll
- Pengaturan bisnis dan peran

**Tidak termasuk pada fase ini:**
- Aplikasi untuk pelanggan
- Integrasi pembayaran online (payment gateway)
- Layanan antar jemput dan kurir
- Pengiriman WhatsApp sungguhan (saat ini hanya toggle pengaturan)

## 6. Alur Utama

### 6.1 Login

- **Owner:** masuk dengan Owner ID (contoh `OWN-001`) dan PIN 4 digit.
- **Kasir/karyawan:** masuk dengan kode cabang (contoh `KMG`) dan PIN cabang 4 digit.

### 6.2 Alur POS Kasir

1. Kasir membuka shift dengan modal awal.
2. Kasir membuat order baru: memilih pelanggan terdaftar atau walk-in, lalu memilih layanan dan jumlah.
3. Sistem menghitung harga dari override cabang jika ada, atau harga dasar jika tidak ada.
4. Kasir memilih metode pembayaran: Cash, QRIS, Debit/Transfer, atau Saldo pelanggan.
5. Setelah lunas, sistem memberi cashback sesuai tier ke saldo pelanggan.
6. Struk ditampilkan dan dapat dicetak.
7. Kasir memajukan stage order di papan POS sesuai progres produksi.
8. Di akhir shift, kasir menghitung uang fisik dan menutup shift. Sistem membandingkannya dengan kas yang diharapkan.

### 6.3 Alur Owner

- **Dashboard:** omzet, jumlah order, completion rate, pelanggan baru, tren bulanan, performa cabang, bauran layanan, dan bauran pembayaran. Dapat difilter berdasarkan rentang tanggal dan cabang.
- **Order:** memantau semua tiket di semua cabang dan memajukan stage.
- **Inventori:** nilai stok total, stok rendah per cabang, pencatatan stok masuk dan keluar, penyesuaian, dan transfer antar cabang.
- **Layanan dan harga:** mengelola layanan, resep bahan, kategori, dan override harga per cabang.
- **Keuangan:** P&L per cabang dan per bulan, serta pencatatan biaya operasional.
- **Laporan:** bauran layanan, bauran pembayaran, dan pelanggan paling loyal.
- **Karyawan dan payroll:** absensi harian, pengelolaan karyawan, dan proses payroll.
- **Pengaturan:** profil bisnis, notifikasi, pengaturan WhatsApp, dan peran beserta permission-nya.

### 6.4 Alur Transfer Stok

```
Pending ──> Approved ──> Received
   │
   └──> Rejected
```

Transfer diajukan oleh cabang pengirim atau penerima, disetujui owner, lalu diterima di cabang tujuan. Stok hanya berpindah setelah status Approved.

## 7. Requirement Fungsional

### 7.1 POS (P)

| ID | Requirement |
|---|---|
| P1 | Kasir dapat membuka shift dengan modal awal dan menutupnya dengan uang hitung. |
| P2 | Order dapat dibuat untuk pelanggan terdaftar atau walk-in. |
| P3 | Harga layanan memakai override cabang jika tersedia. |
| P4 | Kuantitas dibulatkan sesuai satuan (kelipatan 0,5 untuk kg dan m², kelipatan 1 untuk pcs dan pair) dan tidak boleh di bawah minimum layanan. |
| P5 | Pembayaran mendukung Cash, QRIS, Debit/Transfer, dan Saldo pelanggan. |
| P6 | Pembayaran Cash menghitung kembalian. Pembayaran Saldo ditolak jika saldo tidak cukup. |
| P7 | Cashback tier masuk ke saldo setelah transaksi lunas. |
| P8 | Struk dapat dilihat dan dicetak. |
| P9 | Stage order diperbarui dari papan POS. |

### 7.2 Produksi (O)

| ID | Requirement |
|---|---|
| O1 | Estimasi selesai dihitung dari layanan terlama, dijadwalkan pukul 14:00 WIB. Layanan express-only selesai dalam 6 jam. |
| O2 | Owner dan kasir dapat melihat tiket berdasarkan stage. |

### 7.3 Pelanggan (C)

| ID | Requirement |
|---|---|
| C1 | Pelanggan dapat didaftarkan dengan nomor telepon, tier, dan cabang asal. |
| C2 | Profil pelanggan menampilkan saldo, poin, jumlah kunjungan, total belanja, dan layanan favorit. |

### 7.4 Stok (I)

| ID | Requirement |
|---|---|
| I1 | Stok tercatat per cabang, dengan minimum level dan peringatan stok rendah. |
| I2 | Stok masuk, stok keluar (dengan alasan), dan penyesuaian tercatat dengan jejak audit. |
| I3 | Transfer antar cabang mengikuti alur Pending, Approved, lalu Received, atau Rejected. |
| I4 | Owner dapat mengaktifkan pemblokiran stok negatif (`blockNegativeStock`). |

### 7.5 Keuangan (F)

| ID | Requirement |
|---|---|
| F1 | P&L tersedia per cabang dan per bulan, mencakup omzet, biaya, payroll, laba bersih, dan margin. |
| F2 | Biaya operasional dicatat dengan kategori yang sudah ditentukan. |

### 7.6 Karyawan (E)

| ID | Requirement |
|---|---|
| E1 | Absensi harian dengan status Present, Late, atau On leave. |
| E2 | Owner dapat menjadwalkan dan menjalankan payroll. |

### 7.7 Pengaturan (S)

| ID | Requirement |
|---|---|
| S1 | Pengaturan profil bisnis, mata uang (IDR), dan zona waktu (Asia/Jakarta). |
| S2 | Konfigurasi notifikasi dan peran dengan permission granular. |

## 8. Aturan Bisnis

- Harga disimpan dalam rupiah bulat dan dibulatkan dengan `Math.round`.
- Cashback dihitung sebagai total dikali tarif tier, lalu dibulatkan.
- Tarif cashback: Gold 5%, Silver 3%, Member 2%, Basic 1%, Non-member 0%.
- Estimasi selesai order mengikuti layanan dengan waktu pengerjaan terlama.
- Transfer stok hanya dapat diterima setelah disetujui.
- Pembayaran dengan saldo tidak boleh melebihi saldo pelanggan.

## 9. Kebutuhan Non-Fungsional

- **Keamanan:** token sesi harus ditandatangani server dan tidak boleh sama dengan ID pengguna. PIN dimiliki per pengguna, bukan per cabang. Permission wajib ditegakkan di server, bukan hanya di UI.
- **Audit:** setiap perubahan stok, harga, dan saldo tercatat dengan pengguna dan waktu.
- **Performa:** kasir dapat menyelesaikan transaksi dalam beberapa ketukan.
- **Zona waktu:** seluruh tanggal dan jam menggunakan WIB.
- **Responsif:** POS dapat digunakan di tablet dan layar kecil.
- **Kualitas:** logika inti (harga, permission, stage, dan inventori) memiliki unit test. Saat ini terdapat 10 file test.

## 10. Kontrak API yang Diharapkan

Frontend sudah memanggil endpoint berikut melalui `httpRequest`:

| Area | Endpoint |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/pin` |
| POS | `GET /pos/dashboard`, `POST /pos/checkout`, `POST /pos/orders/:id/pay`, `PATCH /pos/orders/:id/stage`, `GET /pos/receipts/:id`, `GET /pos/shift`, `POST /pos/shift/open`, `POST /pos/shift/close`, `POST /pos/shift/reopen` |
| Pelanggan | `POST /customers`, `GET /customers` |
| Owner | `GET /owner/dashboard`, `GET /owner/finance`, `GET /owner/reports`, `POST /owner/branches`, `POST /owner/services`, `PATCH /owner/services/:id`, `POST /owner/expenses`, `POST /owner/employees`, `GET /owner/settings`, `PATCH /owner/settings`, dan lainnya |
| Inventori | `GET /inventory/overview`, `GET /inventory/branches/:code`, `POST /inventory/stock-in`, `POST /inventory/stock-out`, `POST /inventory/transfers`, dan aksi approve, reject, serta receive |
| Katalog | `GET /branches`, `GET /services`, `GET /categories`, `GET /employees`, `GET /orders`, `GET /transfers`, `GET /materials` |

Endpoint di atas adalah kontrak yang diharapkan dari frontend. Detail request dan response perlu dikonfirmasi saat backend dibangun.

## 11. Metrik Keberhasilan (Usulan)

- Waktu rata-rata dari membuka order hingga pembayaran lunas di bawah 60 detik.
- 100% transfer stok memiliki status akhir (Received atau Rejected) dalam 24 jam.
- Selisih kas saat tutup shift di bawah 1% dari omzet harian.
- Seluruh endpoint yang memerlukan permission ditolak oleh server jika permission tidak dimiliki.

## 12. Gap dan Risiko Teknis

| # | Area | Temuan | Dampak |
|---|---|---|---|
| 1 | Backend | Belum ada. Seluruh data masih mock. | Aplikasi belum bisa dipakai operasional. |
| 2 | Keamanan sesi | Token Bearer berisi `session.id`, disimpan di `localStorage`. | Mudah dipalsukan jika ID diketahui. |
| 3 | Autentikasi | PIN cabang dipakai bersama oleh semua kasir di cabang. | Tidak ada jejak siapa kasir yang melakukan transaksi. |
| 4 | Permission | Matriks granular 23 permission belum ditegakkan di route maupun API. | Peran Cashier bisa mengakses fitur di luar haknya jika dibuka langsung. |
| 5 | Data stok dan gaji | Pencatatan memakai nama bebas, tidak terhubung ke master bahan atau karyawan. | Laporan sulit direkonsiliasi. |
| 6 | Diskon dan biaya pickup | Selalu bernilai 0 dan belum punya alur. | Fitur diskon belum bisa dipakai. |
| 7 | Notifikasi WhatsApp | Baru berupa toggle pengaturan. | Tidak ada pengiriman pesan. |
| 8 | Poin pelanggan | Field `points` ada di model, tetapi aturan perolehan dan penukaran belum terlihat. | Fitur poin belum jelas. |
| 9 | Tier membership | Diisi manual. Tidak ada aturan kenaikan otomatis. | Perlu keputusan bisnis. |
| 10 | Dokumentasi | Tidak ada README. Repositori hanya memiliki 3 commit. | Onboarding developer sulit. |

## 13. Pertanyaan Terbuka

1. Apakah backend akan dibangun sendiri atau menggunakan layanan pihak ketiga (misalnya Supabase)?
2. Apakah notifikasi WhatsApp akan diintegrasikan dengan provider tertentu?
3. Apakah tier membership naik otomatis berdasarkan total belanja, atau tetap diatur manual?
4. Apakah diskon dan biaya pickup termasuk dalam fase ini?
5. Apakah dua model peran (owner dan employee) akan digabung dengan empat peran granular?
6. Apakah poin pelanggan akan dipakai untuk penukaran hadiah?
7. Apakah pengguna dan cabang akan dikelola per tenant jika aplikasi ini dijual ke bisnis laundry lain?

## 14. Langkah Berikutnya (Usulan)

1. Menjawab pertanyaan terbuka di bagian 13.
2. Menentukan stack backend dan mengimplementasikan kontrak API di bagian 10.
3. Menegakkan permission di server sebelum fitur dirilis ke kasir.
4. Mengganti token sesi dengan token yang ditandatangani.
5. Menambahkan README dan dokumentasi setup.
