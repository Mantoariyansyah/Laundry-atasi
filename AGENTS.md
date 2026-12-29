# AGENTS.md — Panduan Pengembangan Workspace Laundry Management

Dokumen ini wajib dibaca oleh setiap kontributor dan AI agent sebelum mengubah apa pun di workspace ini.

## 1. Peta Workspace

```text
laundry-management/
├── laundry-management-fe/   # Frontend existing — React 19 + TypeScript + Vite (DILINDUNGI)
├── laundry-management-be/   # Backend API — Fastify + TypeScript + Prisma + PostgreSQL
├── README.md                # Ringkasan workspace, cara menjalankan, kontrak API, keputusan terbuka
└── AGENTS.md                # Aturan ini
```

Kedua project **terpisah**: masing-masing punya `package.json`, dependency, konfigurasi, dan `.env` sendiri. Jangan menggabungkan source code atau dependency keduanya.

**Git:** root `laundry-management/` adalah git repository (monorepo) dengan remote `origin` → `https://github.com/Mantoariyansyah/Laundry-atasi.git`, branch `main`. Riwayat git frontend dipindahkan ke root; jangan membuat repo git baru di dalam `laundry-management-fe/` atau `laundry-management-be/`. Jangan commit `.env`, `.pgdata`, `node_modules`, `dist`, `src/generated`, atau artefak build lain.

## 2. Prioritas Utama: Lindungi Frontend Existing

`laundry-management-fe/` adalah project existing yang sudah selesai dan **tidak boleh diubah tanpa instruksi eksplisit** dari pemilik produk untuk fitur atau integrasi tertentu.

Dilarang (kecuali diminta eksplisit):

- Membuat ulang frontend atau melakukan redesign UI/UX.
- Mengubah layout, styling, warna, komponen, ikon, teks, atau navigasi.
- Menghapus halaman, route, komponen, atau fitur yang sudah ada.
- Mengubah business logic yang sudah berjalan (pricing, cashback, stage, draft POS, filter tanggal, dsb.).
- Mengganti framework, library, atau versi dependency.
- Refactoring, rename massal, atau perubahan format yang tidak diminta.
- Menimpa file konfigurasi (`vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `package.json`, `package-lock.json`, `.env.example`).
- Mengubah konfigurasi database atau API (`VITE_API_BASE_URL`, `VITE_USE_MOCK`) secara sepihak.
- Menghapus atau mengubah file di folder `.git` frontend.

Jika sebuah tugas integrasi memang menuntut perubahan frontend (misalnya menambah proxy Vite, field token, menghapus akun demo), **berhenti, jelaskan dampaknya, dan minta persetujuan** sebelum mengedit.

## 3. Aturan Backend

- Stack: **Fastify 5 + TypeScript (ESM/NodeNext) + Prisma 7.10 (`@prisma/adapter-pg`) + PostgreSQL + Zod 4 + Vitest 5**.
- Struktur target: `src/modules/<domain>/` berisi route, service, dan schema Zod; `src/plugins/` untuk auth/RBAC; `src/lib/` untuk utilitas lintas modul; `src/app.ts` hanya merakit plugin/route.
- Import relatif memakai ekstensi `.js` (contoh: `./config/env.js`) karena project ESM + NodeNext.
- Gunakan `ApiError` dari `src/lib/api-error.ts`; error envelope selalu `{ code, message, details? }` dengan HTTP status yang sesuai.
- Kode error & HTTP status mengikuti perilaku mock frontend (`laundry-management-fe/src/mocks/repository.ts`), misalnya `VALIDATION` 422, `INVALID_CREDENTIALS`/`INVALID_PIN` 401, `CONFLICT` 409, `NOT_FOUND` 404, `INSUFFICIENT_CASH` 422, `SHIFT_CLOSED` 409.
- Validasi input dengan Zod di boundary route; jangan percaya `branchCode`, `cashier`, `role`, atau harga dari client untuk data yang bersifat otorisasi/perhitungan.
- **Otorisasi ditegakkan di backend** (frontend hanya kosmetik):
  - Owner: semua endpoint `/owner/*`, `GET /orders`, `GET /customers`, `GET /employees`, `PATCH` stage via owner, dll.
  - Kasir: hanya endpoint `/pos/*`, `POST /customers`, `GET /orders/:id` (cabangnya sendiri), dan data cabangnya; `POST /pos/checkout` wajib memakai cabang dari sesi.
  - Jangan pernah mengembalikan `pin`/`pinHash` cabang atau hash token.
- PIN di-hash (scrypt/Argon2/bcrypt), token sesi opaque & disimpan sebagai hash; jangan mencatat token/PIN di log.
- Uang = integer rupiah; kuantitas = number; waktu = ISO 8601 dengan offset `+07:00` saat dikirim ke frontend (lihat bagian konvensi).
- Migrasi Prisma: file migrasi di `prisma/migrations/` di-commit; jangan mengubah migrasi yang sudah diterapkan — buat migrasi baru. Jangan menjalankan perintah destruktif (`migrate reset`, `db push --force-reset`, drop) tanpa persetujuan.
- Rahasia hanya di `.env` (git-ignored); jangan menulis kredensial asli di `.env.example`, README, test, atau source.
- Setiap modul baru harus punya test (minimal happy path + error validasi utama) di `tests/`.

## 4. Konvensi Kontrak API (Wajib Cocok dengan Frontend)

Sumber kebenaran bentuk data: `laundry-management-fe/src/types/domain.ts`. Prefix semua route: `/api`.

- **Auth:** `Authorization: Bearer <token>`. Saat ini frontend mengirim `SessionUser.id` sebagai token; backend mengembalikan token opaque di field `id`. Jangan memutuskan mengubah `http.ts` tanpa persetujuan.
- **Mode frontend:** default pengembangan adalah backend nyata (`VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api`, proxy Vite `/api` → `http://127.0.0.1:3000`). Jalankan backend + PostgreSQL dev sebelum `npm run dev` frontend. PIN cabang tidak pernah dikembalikan API; UI hanya menampilkan status `pinUpdatedByName`/`pinUpdatedAt`. Halaman login memakai `GET /api/auth/branches` (publik, tanpa PIN) untuk pilihan cabang POS; halaman login harus muat tanpa scroll pada viewport desktop umum (diuji 1024×600 s.d. 1440×900).
- **Enum harus persis**:
  - `role`: `owner` | `employee`
  - `PaymentMethod`: `Cash`, `QRIS`, `Debit / Transfer`, `Customer wallet`
  - `PaymentStatus`: `Paid`, `Unpaid`
  - `ProductionStage`: `Received`, `Sorting`, `Washing`, `Drying`, `Ironing`, `Packing`, `Ready for pickup`, `Completed`
  - `MembershipTier`: `Gold member`, `Silver member`, `Member`, `Basic member`, `Non-member`
  - `ServiceUnit`: `kg`, `pcs`, `m²`, `pair`; `MaterialUnit`: `kg`, `L`, `roll`, `pcs`
  - `TransferStatus`: `Pending`, `Approved`, `Received`, `Rejected`
  - `StockMovementType`: `Stock in`, `Stock out`, `Transfer`
  - `Employee.todayStatus`: `Present`, `Late`, `On leave`; status shift: `Open`, `Closed`; payroll: `Scheduled`, `Approved`
- **Tanggal & waktu:** timestamp dikirim sebagai ISO 8601 dengan offset `+07:00` (contoh `2026-12-16T10:14:00+07:00`), **bukan** UTC `Z`, karena frontend mengambil 10 karakter pertama string sebagai tanggal Asia/Jakarta. Tanggal kalender (`BranchStockRecord.date`, `SalaryRecord.date`, `from`/`to`) memakai `yyyy-mm-dd`.
- **Uang:** rupiah bulat (integer) untuk harga, total, stok, gaji, pengeluaran. Field `xJt` di `DashboardSummary`/`FinanceData` adalah **juta rupiah** (1 desimal). `PosDashboardSummary.monthlyRevenue[].value` dalam **rupiah**. Jangan tertukar.
- **Rentang tanggal Owner:** `scope=ALL|<KODE>&from=yyyy-mm-dd&to=yyyy-mm-dd`, inklusif. Frontend saat ini membatasi 2026-01-01 s.d. 2026-12-16; backend sebaiknya menerima tanggal valid apa pun dan mengembalikan `from`/`to` yang sudah dinormalisasi.
- **Bentuk list:** endpoint baca mengembalikan array penuh (frontend memfilter/paginasi di client). Jangan mengubah menjadi objek berpaginasi tanpa koordinasi.
- **ID:** `ORD-2494+`, `STK-0031+`, `SAL-0019+`, `TRF-0242+`, `EXP-001+`, `svc-010+`, `mv-100+`; gunakan tabel `counters` dan hormati ID seed demo (`ORD-2493`, `ORD-2487`, `svc-001`, kode cabang `KMG`…) agar tautan UI tetap valid.
- **Perilaku bisnis acuan:** `laundry-management-fe/src/mocks/repository.ts` dan `seed.ts`. Contoh: checkout menghitung ulang harga di server; POS stage hanya maju; owner advance butuh order `Paid`; shift harus `Open` untuk checkout; customer phone unik setelah normalisasi.

## 5. Perintah & Checklist Verifikasi

Frontend (hanya jika memang diizinkan mengubahnya):

```powershell
cd laundry-management-fe
npm run typecheck
npm run lint        # 0 error; 7 warning lama dapat diterima
npm run test        # 10 file test
npm run build
```

Backend:

```powershell
cd laundry-management-be
npm run prisma:generate   # setelah mengubah schema.prisma
npm run typecheck
npm run lint
npm run test
npm run build
```

Definisi selesai untuk perubahan backend: typecheck, lint, test, dan build lulus; bentuk respons diverifikasi terhadap `domain.ts`; error validasi utama diuji; README/AGENTS diperbarui bila kontrak atau perintah berubah.

## 6. Database

- PostgreSQL lokal: database `atasi_laundry_dev`; role aplikasi `atasi_app` (read/write) dan `atasi_mcp_readonly` (read-only via MCP).
- Isi `DATABASE_URL` di `laundry-management-be/.env` sebelum migrasi/seed/query. Jika belum ada, jangan mengarang kredensial; laporkan sebagai blocker.
- Skema: `laundry-management-be/prisma/schema.prisma`; konfigurasi Prisma 7: `prisma.config.ts`; client hasil generate di `src/generated/prisma` (git-ignored).
- Seed yang direncanakan: 8 cabang, role & settings default, akun owner, kategori & layanan, material, contoh transaksi — harus mempertahankan ID demo yang ditautkan UI.

## 7. Keputusan Terbuka (jangan diputuskan sendiri)

Lihat bagian 9 `README.md`: sumber angka keuangan, relasi buku stok/gaji Owner dengan stok material/payroll, format token, jangkar waktu 16 Des 2026 vs jam nyata, branding publik, akun demo di login, dan status git root. Tanyakan pemilik produk sebelum mengimplementasikan hal yang bergantung pada keputusan tersebut.

## 8. Alur Kerja Agent

1. Baca `README.md`, `AGENTS.md`, dan file terkait sebelum mengedit.
2. Audit dulu (read-only) bila tugas besar atau ambigu; jangan mengubah file di luar scope.
3. Utamakan perubahan kecil, terverifikasi, dan konsisten dengan pola yang ada.
4. Jangan menghapus atau menimpa pekerjaan pengguna yang belum dipahami.
5. Jangan membuat komit git, push, atau mengubah remote tanpa diminta.
6. Setelah selesai: laporkan file yang diubah, hasil verifikasi, dan hal yang belum selesai/terblokir.
