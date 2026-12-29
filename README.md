# Laundry Management — Atasi Laundry

Workspace utama pengembangan **Atasi Laundry Management System**: frontend existing dan backend API dalam satu folder (monorepo), tetap terpisah sebagai dua project dengan konfigurasi dan dependency masing-masing.

**Repository:** `https://github.com/Mantoariyansyah/Laundry-atasi` (branch `main`).

```text
laundry-management/
├── laundry-management-fe/   # Frontend existing (React 19 + TypeScript + Vite) — DILINDUNGI
├── laundry-management-be/   # Backend API (Fastify + TypeScript + Prisma + PostgreSQL)
├── README.md                # Dokumen ini
└── AGENTS.md                # Aturan pengembangan untuk kontributor & AI agent
```

> **Prinsip utama:** frontend existing adalah aset yang sudah jadi. Perubahan frontend hanya boleh dilakukan atas instruksi eksplisit untuk fitur atau integrasi tertentu. Baca `AGENTS.md` sebelum menyentuh kode.

---

## 1. Status Saat Ini

| Bagian | Status |
|---|---|
| `laundry-management-fe/` | **Existing, terhubung ke backend.** Dipindahkan dari `project-atasi/laundry-management-fe`; penyesuaian integrasi minimal: proxy Vite `/api` → backend, default `VITE_USE_MOCK=false`, login ringkas tanpa scroll + pilihan cabang POS (daftar dari `GET /api/auth/branches`), status PIN cabang di Pengaturan → Cabang (PIN tidak ditampilkan), field `pinUpdatedByName`/`pinUpdatedAt` pada tipe `Branch`. |
| `laundry-management-be/` | **Backend fungsional (ERD v0.3).** Fastify 5, Prisma 7.10, PostgreSQL, Zod 4, multi-tenant + RLS policies, autentikasi sesi opaque, modul auth, katalog, POS (shift/checkout/pay/stage/struk), Owner (dashboard/finance/reports/expenses/settings/branches/services/payroll/advance), inventaris lengkap. 30 test integrasi lulus. |
| Database | Cluster PostgreSQL 19 lokal khusus proyek di `laundry-management-be/.pgdata` (port 55432): `atasi_laundry_dev` & `atasi_laundry_test`, sudah berisi 2 migrasi + seed. |
| Root workspace | **Monorepo git** — root `laundry-management/` adalah git repository dengan remote `origin` → `https://github.com/Mantoariyansyah/Laundry-atasi.git`, branch `main`. Riwayat git frontend dipindahkan ke root. |

**Sudah berjalan di backend:**

- `GET /api/health`
- Auth: `GET /api/auth/branches` (publik: daftar cabang aktif untuk pilihan cabang POS di halaman login; tanpa PIN), `POST /api/auth/login` (owner & kasir 1 langkah + auto-pilih akun; dukungan `slug:identifier` untuk multi-tenant), `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/pin` (owner; revoke semua sesi)
- Katalog: `GET /branches` (PIN tidak pernah dikembalikan; status `pinUpdatedByName`/`pinUpdatedAt`), `/customers`, `/services`, `/services/categories`, `/employees`, `/orders`, `/orders/:orderId`, `/inventory/materials`, `/inventory/movements`, `/inventory/transfers`
- POS: `GET /pos/dashboard?date=`, `GET/POST /pos/shift`, `POST /pos/shift/open|close|reopen`, `POST /customers`, `POST /pos/checkout`, `POST /pos/orders/:orderId/pay`, `PATCH /pos/orders/:orderId/stage`, `GET /pos/receipts/latest|:orderId`
- Owner: `GET /owner/dashboard|finance|reports` (agregasi nyata dari order/pengeluaran/gaji/stok), `POST /owner/finance/expenses`, `POST /owner/branches`, `PUT /owner/branches/:code/pin`, `POST /owner/orders/:orderId/advance`, `POST/PUT /owner/services`, `PUT /owner/services/:id/pricing`, `POST /owner/services/categories`, `POST /owner/employees`, `GET /owner/payroll`, `POST /owner/payroll/run`, `GET/PATCH /owner/settings`, `PUT /owner/settings/roles/:roleKey`
- Inventaris: `GET/POST /owner/inventory/stock-records`, `GET/POST /owner/inventory/salary-records`, `GET /owner/inventory/overview`, `GET /owner/inventory/branches/:branchCode`, `POST /owner/inventory/stock-in|stock-out|adjust`, `POST /owner/inventory/transfers`, `POST /owner/inventory/transfers/:id/approve|reject|receive`, `PUT /owner/inventory/settings`
- Semua error memakai envelope seragam `{ code, message, details? }`; CORS untuk origin frontend; Prisma error P2002/P2025/P2003/P2034 dipetakan ke HTTP yang sesuai.

---

## 2. Teknologi

| Lapisan | Frontend (`laundry-management-fe`) | Backend (`laundry-management-be`) |
|---|---|---|
| Bahasa | TypeScript 6 | TypeScript 6 (ESM, NodeNext) |
| Runtime | Browser | Node.js 22 (disarankan ≥ 22.18) |
| Framework | React 19, Vite 8 | Fastify 5 |
| Routing | TanStack Router (file-based) | Route modul per domain |
| Data | TanStack Query 5 | Prisma 7 + `@prisma/adapter-pg` |
| Validasi | React Hook Form 7 + Zod 4 | Zod 4 |
| Database | — (mock in-memory saat `VITE_USE_MOCK=true`) | PostgreSQL |
| Test | Vitest 5 + jsdom | Vitest 5 |
| Lint | ESLint 10 | ESLint 10 |

---

## 3. Menjalankan Frontend

```powershell
cd laundry-management-fe
npm install          # hanya jika node_modules belum ada
npm run dev          # http://localhost:5173
```

Perintah lain:

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

Environment frontend (lihat `laundry-management-fe/.env.example`):

| Variabel | Default | Keterangan |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Base URL backend (relatif; diteruskan proxy Vite saat dev/preview). |
| `VITE_USE_MOCK` | `false` | `false` = HTTP ke backend; `true` = repository mock in-memory. |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:3000` | Target proxy Vite untuk `/api` (dev & preview). |

File `.env` lokal sudah dibuat dengan nilai di atas (git-ignored); `.env.example` memuat default yang sama. Selama backend berjalan di `http://127.0.0.1:3000`, `npm run dev` di frontend langsung terhubung ke API melalui `http://localhost:5173/api/...` tanpa konfigurasi tambahan. Untuk memakai mock lagi, set `VITE_USE_MOCK=true` di `.env`.

---

## 4. Menjalankan Backend

Prasyarat: Node.js 22+, npm 11+, PostgreSQL 19 (bin `initdb`/`pg_ctl`/`psql`). Cluster pengembangan proyek sudah tersedia di `laundry-management-be/.pgdata` (git-ignored) pada port **55432** dan `.env` lokal sudah dibuat mengarah ke sana.

```powershell
cd laundry-management-be
npm install
# Jika .pgdata belum berjalan:
# & 'C:\Program Files\PostgreSQL\19\bin\pg_ctl.exe' -D .\.pgdata -o '"-p 55432"' -l .\.pgdata\server.log start
npm run prisma:generate           # generate client ke src/generated/prisma (git-ignored)
npm run prisma:migrate            # (dev) buat/terapkan migrasi; gunakan `npm run prisma:deploy` untuk menerapkan migrasi yang ada
npm run prisma:seed               # reset + isi data demo (tenant atasi, 8 cabang, dll.)
npm run dev                       # http://localhost:3000/api/health
```

Untuk memakai cluster PostgreSQL utama di port 5432, ubah `DATABASE_URL` di `.env` ke user aplikasi yang memiliki hak tulis lalu jalankan `npm run prisma:deploy`.

Perintah lain:

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
npm run start                     # node dist/server.js
npm run prisma:validate
npm run prisma:studio
```

Environment backend (lihat `laundry-management-be/.env.example`):

| Variabel | Default | Keterangan |
|---|---|---|
| `NODE_ENV` | `development` | `development` / `test` / `production`. |
| `HOST` | `0.0.0.0` | Host listen Fastify. |
| `PORT` | `3000` | Port API. |
| `DATABASE_URL` | — | Connection string PostgreSQL user aplikasi (wajib untuk migrasi & query). |
| `TEST_DATABASE_URL` | — | Database terpisah untuk integration test (`npm run test`); jika kosong, test memakai `DATABASE_URL`. |
| `CORS_ORIGIN` | `http://localhost:5173` | Origin browser yang diizinkan (pisahkan dengan koma; `*` untuk semua). |
| `APP_TIMEZONE` | `Asia/Jakarta` | Zona waktu bisnis untuk agregasi harian. |
| `SESSION_TTL_HOURS` | `12` | Umur token sesi. |
| `SEED_OWNER_ID` / `SEED_OWNER_PIN` / `SEED_TENANT_SLUG` | `OWN-001` / `1812` / `atasi` | Nilai default seed/demo. |

**Catatan database lokal saat ini:**

- Cluster dev proyek: `laundry-management-be/.pgdata` (port 55432, trust auth lokal), role aplikasi `atasi_app`, database `atasi_laundry_dev` (dev) dan `atasi_laundry_test` (test). Kredensial di `.env` hanya untuk cluster lokal ini dan tidak boleh dipakai di produksi.
- Cluster PostgreSQL utama di port 5432 (database `atasi_laundry_dev` milik user lain) tidak diubah.
- Migrasi: `prisma/migrations/20261228165819_init` (skema ERD v0.3 + 95 FK komposit + CHECK + partial unique index shift Open + RLS policy) dan `20261229000000_allow_negative_stock` (menghapus CHECK qty ≥ 0 agar pengaturan `blockNegativeStock` dapat dikendalikan aplikasi).
- **RLS:** policy `tenant_isolation_*` sudah aktif di semua tabel bisnis dan setiap request memanggil `set_config('app.tenant_id', …, true)` lewat `withTenant()`. Pada cluster lokal, role `atasi_app` adalah pemilik tabel sehingga policy belum dipaksa (owner bypass). Untuk produksi: pakai role aplikasi non-pemilik tanpa `BYPASSRLS` (atau `FORCE ROW LEVEL SECURITY`) dan fungsi `SECURITY DEFINER` untuk lookup login publik.
- Seed demo: tenant `atasi` (slug `atasi`), 8 cabang + PIN demo, 23 permission + 4 role, 72 karyawan, 9 layanan + resep/override, 7 material + stok, 8 pelanggan, 16 order demo (termasuk `ORD-2493`, `ORD-2487`) + riwayat order sintetis 1 Jan–15 Des 2026 (total ±729 order) agar dasbor, pertumbuhan periode, dan laporan 12 bulan realistis; gaji & pengeluaran bulanan Jan–Nov; shift `SFT-024` terbuka, mutasi kas, buku stok/gaji, pengeluaran, payroll, dan counter ID. Seed dijalankan ulang setiap integration test (test penuh ±3,5 menit).

**Catatan engine:** npm saat ini memberi peringatan `EBADENGINE` untuk dua dependency transitif Prisma (`hookified`, `hashery` meminta Node ≥ 22.18) pada Node 22.15; instalasi, generate, typecheck, test, dan build tetap berhasil. Upgrade Node ke ≥ 22.18 disarankan.

---

## 5. Arsitektur Frontend (Ringkas)

Frontend sudah memiliki layer service yang menjadi **kontrak integrasi**:

- `src/types/domain.ts` — seluruh tipe data/response API.
- `src/services/http.ts` — wrapper `fetch`: `Authorization: Bearer <session.id>`, JSON, dukungan `204`, error `{ code, message }` atau `{ error: { code, message } }`.
- `src/services/{auth,catalog,owner,pos,inventory}.service.ts` — 53 method; tiap method bercabang: `env.useMock ? mockRepository... : httpRequest(...)`.
- `src/mocks/` — implementasi mock in-memory + data seed; berguna sebagai spesifikasi perilaku bisnis, validasi, dan kode error.
- Auth: login tunggal `POST /auth/login` (`{ role, staffId, pin }` → `SessionUser`); owner `OWN-001` + PIN `1812`; kasir kode cabang + PIN cabang (KMG `2401`, DGO `3182`, MTG `4726`, SPD `5308`, PDI `6145`, BSD `7260`, BTR `8354`, KGD `9417`).
- State lokal: `localStorage` untuk sesi, bahasa, rentang tanggal Owner, draft POS, nama & logo bisnis, preferensi sidebar.

Modul frontend:

- **Owner:** Dasbor, Manajemen Cabang, Manajemen Pesanan, Manajemen Inventaris (Ringkasan, Pencatatan stok, Gaji karyawan, Riwayat & laporan), Manajemen Layanan (Kategori & harga, Daftar layanan), Manajemen Keuangan, Pengaturan (Umum, Notifikasi, Peran & akses, Cabang).
- **POS:** Dasbor, Transaksi Baru (Pelanggan → Layanan → Pembayaran → Struk), Daftar Pesanan, Pelanggan, Layanan, Akun Saya, Struk.

Detail lengkap ada di riwayat audit; sumber kebenaran tetap kode frontend.

---

## 6. Arsitektur Backend & Database

### Struktur target modul

```text
laundry-management-be/src/
├── app.ts                  # buildApp(): CORS, error handler, register routes (prefix /api)
├── server.ts               # bootstrap + graceful shutdown
├── config/env.ts           # validasi environment (Zod)
├── lib/                    # api-error, prisma client, (berikutnya) password, pricing, dates, serializers
├── plugins/                # (berikutnya) auth, authorize/RBAC
├── modules/                # (berikutnya) auth, branches, customers, services, orders, shifts,
│                           #   pos-dashboard, inventory, payroll, finance, settings
├── routes/                 # route yang sudah terpasang (saat ini: health)
├── generated/prisma/       # Prisma client hasil generate (git-ignored)
└── types/                  # tipe response API (cermin domain.ts)
```

### Skema database (Prisma)

File: `laundry-management-be/prisma/schema.prisma` (sudah tervalidasi & client ter-generate).

| Domain | Tabel |
|---|---|
| Cabang & orang | `branches`, `employees`, `owner_accounts`, `sessions` |
| Pengaturan | `business_settings` (singleton), `roles`, `payroll_state` (singleton) |
| Pelanggan & layanan | `customers`, `service_categories`, `services`, `service_recipe_lines`, `service_branch_overrides` |
| Material & stok | `materials`, `material_stock`, `stock_movements`, `transfers`, `transfer_items` |
| Order & POS | `orders`, `order_items`, `shifts`, `shift_cash_movements` |
| Keuangan & buku Owner | `expenses`, `branch_stock_records`, `salary_records`, `counters` |

Konvensi database:

- Uang disimpan sebagai integer rupiah; kuantitas `Float`; timestamp `timestamptz(3)` (UTC); tanggal bisnis `date`.
- Nilai enum database dipetakan (`@map`) agar sama persis dengan string yang diharapkan frontend (`"Debit / Transfer"`, `"Customer wallet"`, `"Ready for pickup"`, `"Gold member"`, `"Stock in"`, dst.).
- PIN tidak disimpan plaintext (kolom `pin_hash`); token sesi disimpan sebagai hash SHA-256 di `sessions.id`.
- ID human-readable memakai pola mock (`ORD-2494`, `STK-0031`, `SAL-0019`, `TRF-0242`, `EXP-001`) melalui tabel `counters`.
- Dua buku Owner (`branch_stock_records`, `salary_records`) dibuat terpisah dari stok material (`material_stock`) dan payroll (`payroll_state`) sesuai perilaku mock saat ini — lihat "Keputusan Terbuka".

---

## 7. Kontrak API

- Prefix: `/api` (cocok dengan `VITE_API_BASE_URL=/api`).
- Auth: header `Authorization: Bearer <token>`. **Catatan:** frontend mengirim `SessionUser.id` sebagai token; backend dapat mengembalikan token opaque di field `id` agar tidak perlu mengubah frontend.
- Sukses: JSON sesuai tipe di `src/types/domain.ts` (atau `204` untuk void).
- Error: `{ "code": "...", "message": "...", "details"?: ... }`.
- Enum & bentuk angka mengikuti `domain.ts` (lihat AGENTS.md).

### Endpoint yang dipanggil UI saat ini (31)

| Grup | Endpoint |
|---|---|
| Auth | `POST /auth/login` |
| Baca bersama | `GET /branches`, `GET /customers`, `GET /services`, `GET /services/categories`, `GET /employees`, `GET /orders`, `GET /inventory/materials` |
| Owner | `GET /owner/dashboard?scope=&from=&to=`, `GET /owner/finance?scope=&from=&to=`, `POST /owner/branches`, `PUT /owner/branches/:code/pin`, `POST /owner/services`, `PUT /owner/services/:id`, `PUT /owner/services/:id/pricing`, `POST /owner/services/categories`, `GET /owner/settings`, `PATCH /owner/settings` |
| POS | `GET /pos/dashboard?date=`, `PATCH /pos/orders/:orderId/stage`, `POST /customers`, `POST /pos/checkout`, `GET /orders/:orderId`, `GET /pos/receipts/:orderId` & `/latest`, `GET /pos/shift`, `POST /pos/shift/open`, `POST /pos/shift/close` |
| Inventaris | `GET/POST /owner/inventory/stock-records`, `GET/POST /owner/inventory/salary-records` |

### Kontrak cadangan di layer service, belum dipakai UI (22)

`POST /auth/pin`; `GET /inventory/movements`, `GET /inventory/transfers`; `GET /owner/reports`, `POST /owner/finance/expenses`, `POST /owner/orders/:orderId/advance`, `POST /owner/employees`, `GET /owner/payroll`, `POST /owner/payroll/run`, `PUT /owner/settings/roles/:roleKey`; `POST /pos/orders/:orderId/pay`, `POST /pos/shift/reopen`; `GET /owner/inventory/overview`, `GET /owner/inventory/branches/:branchCode`, `POST /owner/inventory/stock-in`, `POST /owner/inventory/stock-out`, `POST /owner/inventory/adjust`, `POST /owner/inventory/transfers`, `POST /owner/inventory/transfers/:id/approve`, `POST /owner/inventory/transfers/:id/reject`, `POST /owner/inventory/transfers/:id/receive`, `PUT /owner/inventory/settings`.

Aturan bisnis & kode error tiap endpoint ada di `laundry-management-fe/src/mocks/repository.ts` (acuan implementasi).

---

## 8. Rencana Integrasi

1. ✅ Workspace & pemindahan frontend, scaffold backend, skema Prisma, dokumentasi root.
2. Isi `DATABASE_URL`, jalankan migrasi awal, buat seed data (8 cabang, layanan, material, role, settings, akun owner).
3. Implementasi auth (`POST /auth/login`, guard Bearer, RBAC) + endpoint baca bersama + settings/branches.
4. Implementasi modul POS (dashboard, shift, checkout, stage, struk, pelanggan).
5. Implementasi modul Owner (layanan & harga, cabang & PIN, inventaris, keuangan, payroll).
6. Uji kontrak per endpoint (bentuk JSON vs `domain.ts`, kode error).
7. Integrasi frontend: `VITE_USE_MOCK=false`, proxy `/api` di Vite atau backend satu origin (perubahan `vite.config.ts` perlu persetujuan), bersihkan sesi/draft mock lama, uji alur end-to-end.

---

## 9. Keputusan Terbuka (perlu konfirmasi sebelum modul terkait)

1. **Sumber angka dasbor/keuangan:** hitung dari order, pengeluaran, dan catatan gaji nyata (rekomendasi), atau tetap memakai basis bulanan sintetis seperti mock?
2. **`branch_stock_records` vs `material_stock`:** apakah mencatat stok di "Pencatatan stok" harus menambah stok material (`material_stock` + `stock_movements`), atau tetap dua buku terpisah?
3. **`salary_records` vs `payroll_state`:** apakah payroll dihitung dari catatan gaji atau proses terpisah?
4. **Token:** backend mengembalikan token opaque di `SessionUser.id` (tanpa ubah frontend), atau menambah field `token` di frontend (perlu persetujuan)?
5. **Jangkar waktu:** frontend memakai tanggal acuan 16 Des 2026 (`todayDateInput()`), sedangkan backend memakai jam nyata. Perlu keputusan sinkronisasi.
6. **Branding publik:** `GET /owner/settings` butuh owner; login memakai nama bisnis dari localStorage. Perlu endpoint publik `GET /branding` + perubahan hook frontend?
7. **Akun demo di halaman login:** `login.tsx` menampilkan kredensial demo dari `mocks/repository`; harus dihapus/dikondisikan sebelum produksi (perubahan frontend).
8. **Git root:** apakah root `laundry-management/` akan dijadikan git repository sendiri atau frontend tetap repo terpisah?

---

## 10. Keamanan & Catatan Penting

- Frontend saat ini menampilkan kredensial demo (owner & kasir) di halaman login.
- `Branch.pin` ada di tipe `Branch` dan mock mengembalikannya lewat `GET /branches`; backend tidak boleh mengembalikan PIN/hash.
- Guard route & permission di frontend hanya kosmetik; backend wajib menegakkan autentikasi, role, dan cakupan cabang di setiap endpoint.
- Jangan commit `.env`, token, atau kredensial database.
- Frontend menyimpan sesi di `localStorage`; bersihkan key `atasi.*` saat berpindah dari mode mock ke backend.
