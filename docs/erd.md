# ERD: Atasi Laundry

> Diturunkan dari tipe domain di `src/types/domain.ts`, logika di `src/mocks/repository.ts`, konfigurasi di `src/constants/access.ts`, dan kebutuhan backend SaaS multi-tenant. ERD ini adalah rancangan relasional; keputusan yang masih terbuka ditandai *(asumsi)* atau ada di bagian Pertanyaan Terbuka.

**Status:** Draf
**Versi:** 0.3
**Tanggal:** 28 Desember 2026

---

## 1. Diagram

> **Cara membaca diagram:** setiap entitas bisnis memiliki `tenant_id` (FK ke `TENANT`) dan wajib RLS. Untuk menjaga keterbacaan, relasi langsung ke `TENANT` tidak digambar untuk semua tabel; relasi yang digambar fokus pada relasi antarentitas bisnis. Semua FK antarentitas bisnis bersifat **komposit dengan `tenant_id`** (lihat bagian 4). `datetime` = `timestamptz(3)`; uang = integer rupiah; kuantitas = decimal.

```mermaid
erDiagram
    TENANT ||--o{ TENANT_SUBSCRIPTION : "berlangganan"
    TENANT ||--|| SETTINGS : "memiliki pengaturan"
    TENANT ||--o{ ROLE : "memiliki peran"
    TENANT ||--o{ BRANCH : "memiliki cabang"
    TENANT ||--o{ USER : "memiliki akun"
    TENANT ||--o{ AUDIT_LOG : "mencatat audit"
    TENANT ||--o{ COUNTER : "memiliki counter"

    ROLE ||--o{ ROLE_PERMISSION : "memiliki"
    PERMISSION ||--o{ ROLE_PERMISSION : "diberikan lewat"
    ROLE ||--o{ USER : "berperan sebagai"

    BRANCH |o--o{ USER : "menugaskan"
    USER |o--o| EMPLOYEE : "ditautkan ke"
    BRANCH ||--o{ EMPLOYEE : "mempekerjakan"
    USER |o--o{ BRANCH : "mengatur PIN cabang"

    BRANCH ||--o{ DEVICE : "memiliki perangkat POS"
    USER ||--o{ DEVICE : "mendaftarkan"
    USER ||--o{ LOGIN_SESSION : "memiliki sesi"
    BRANCH |o--o{ LOGIN_SESSION : "konteks cabang"
    DEVICE |o--o{ LOGIN_SESSION : "dipakai saat login"

    BRANCH ||--o{ CUSTOMER : "terdaftar di"
    BRANCH ||--o{ ORDER : "menerima"
    BRANCH ||--o{ POS_SHIFT : "memiliki"
    BRANCH ||--o{ MATERIAL_STOCK : "menyimpan"
    BRANCH ||--o{ SERVICE_BRANCH_PRICE : "punya harga"
    BRANCH ||--o{ STOCK_MOVEMENT : "mencatat"
    BRANCH ||--o{ TRANSFER : "mengirim (from)"
    BRANCH ||--o{ TRANSFER : "menerima (to)"
    BRANCH |o--o{ EXPENSE : "dibebankan ke"
    BRANCH ||--o{ BRANCH_STOCK_RECORD : "menerima stok"
    BRANCH ||--o{ SALARY_RECORD : "membayar gaji"

    USER ||--o{ POS_SHIFT : "membuka"
    DEVICE |o--o{ POS_SHIFT : "dipakai saat shift"
    USER ||--o{ ORDER : "membuat"
    USER ||--o{ TRANSFER : "mengajukan / menyetujui / menerima"
    USER ||--o{ STOCK_MOVEMENT : "mencatat"
    USER ||--o{ EXPENSE : "mencatat"
    USER ||--o{ BRANCH_STOCK_RECORD : "mencatat"
    USER ||--o{ SALARY_RECORD : "mencatat"
    USER |o--o{ PAYROLL_RUN : "memproses"
    USER |o--o{ WALLET_TRANSACTION : "mencatat"
    USER |o--o{ POINT_LEDGER : "mencatat"
    USER |o--o{ AUDIT_LOG : "aktor"

    CUSTOMER |o--o{ ORDER : "membuat"
    POS_SHIFT ||--o{ ORDER : "mencatat"
    POS_SHIFT ||--o{ CASH_MOVEMENT : "berisi"
    ORDER ||--|{ ORDER_ITEM : "berisi"
    SERVICE ||--o{ ORDER_ITEM : "dipesan sebagai"
    SERVICE_CATEGORY ||--o{ SERVICE : "mengelompokkan"
    SERVICE ||--o{ SERVICE_BRANCH_PRICE : "di-override"
    SERVICE ||--o{ RECIPE_LINE : "memakai"
    MATERIAL ||--o{ RECIPE_LINE : "dipakai di"
    MATERIAL ||--o{ MATERIAL_STOCK : "dihitung per cabang"
    MATERIAL ||--o{ STOCK_MOVEMENT : "dicatat pada"
    MATERIAL ||--o{ TRANSFER_ITEM : "dikirim"
    MATERIAL |o--o{ BRANCH_STOCK_RECORD : "direkonsiliasi ke"
    TRANSFER |o--o{ STOCK_MOVEMENT : "menghasilkan"
    TRANSFER ||--|{ TRANSFER_ITEM : "berisi"

    CUSTOMER ||--o{ WALLET_TRANSACTION : "memiliki mutasi saldo"
    CUSTOMER ||--o{ POINT_LEDGER : "memiliki mutasi poin"
    ORDER |o--o{ WALLET_TRANSACTION : "terkait"
    ORDER |o--o{ POINT_LEDGER : "terkait"

    EMPLOYEE ||--o{ ATTENDANCE : "memiliki absensi"
    EMPLOYEE ||--o{ PAYROLL_ITEM : "menerima"
    EMPLOYEE |o--o{ SALARY_RECORD : "tercatat di"
    PAYROLL_RUN ||--|{ PAYROLL_ITEM : "berisi"

    TENANT {
        uuid id PK "ID tenant; RLS baris hanya id = app.tenant_id"
        string name "nama bisnis"
        string slug UK "slug unik global untuk URL atau subdomain"
        string legal_name "nama legal"
        string status "active, suspended, cancelled"
        string timezone "Asia/Jakarta"
        string currency "IDR"
        string logo_url "URL logo bisnis di object storage; nullable"
        datetime created_at
        datetime updated_at
    }

    TENANT_SUBSCRIPTION {
        uuid id PK "ID langganan"
        uuid tenant_id FK "WAJIB RLS; ke TENANT"
        string plan "nama paket langganan"
        string status "trialing, active, past_due, cancelled, expired"
        datetime started_at
        datetime ends_at "nullable bila berjalan terus"
        int max_branches "batas cabang"
        int max_users "batas akun pengguna"
        int price "harga langganan rupiah"
        datetime created_at
        datetime updated_at
    }

    SETTINGS {
        uuid tenant_id PK, FK "WAJIB RLS; satu baris per tenant"
        string business_name
        string owner_name
        string owner_email
        string owner_phone
        string address
        string timezone "Asia/Jakarta"
        string currency "IDR"
        boolean daily_summary
        boolean low_stock_alert
        boolean new_transfer_request
        boolean payroll_reminder
        boolean wa_order_received
        boolean wa_order_ready
        boolean wa_payment_receipt
        boolean wa_pickup_reminder
        boolean inv_low_stock_owner
        boolean inv_low_stock_manager
        boolean inv_transfer_approval
        boolean inv_block_negative_stock
        datetime created_at
        datetime updated_at
    }

    ROLE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string key PK "owner, branch_manager, senior_cashier, cashier"
        string label
        string description
        boolean locked "true untuk owner; tidak dapat dibatasi"
        datetime created_at
        datetime updated_at
    }

    PERMISSION {
        string key PK "contoh orders.payment; katalog platform global"
        string group_name
        string label
        string hint
        datetime created_at
        datetime updated_at
    }

    ROLE_PERMISSION {
        uuid tenant_id PK, FK "WAJIB RLS"
        string role_key PK, FK "FK komposit ke ROLE"
        string permission_key PK, FK "ke PERMISSION.key"
        boolean allowed
        datetime created_at
        datetime updated_at
    }

    BRANCH {
        uuid tenant_id PK, FK "WAJIB RLS"
        string branch_code PK "kode cabang; unik per tenant (tenant_id, branch_code)"
        string name
        string city
        string address
        string phone
        string open_hours
        string manager "nama manajer cabang"
        string branch_pin_hash "hash PIN cabang; tidak pernah ditampilkan"
        uuid pin_updated_by_user_id FK "nullable; owner yang terakhir mengatur PIN"
        datetime pin_updated_at "waktu PIN terakhir diatur"
        string logo_url "URL logo khusus cabang; nullable"
        string status "Open, Closed, Inactive"
        date opened_at
        datetime created_at
        datetime updated_at
    }

    USER {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string staff_id "unik per tenant (tenant_id, staff_id); mis. OWN-001 atau KMG-009"
        string name
        string title
        string role "owner, employee; untuk jenis sesi"
        string role_key FK "FK komposit ke ROLE"
        string branch_code FK "nullable untuk owner; FK komposit ke BRANCH"
        string pin_hash "hash PIN pribadi owner; null untuk karyawan"
        datetime pin_updated_at
        string email "unik per tenant (tenant_id, email)"
        string phone
        boolean is_active
        datetime deactivated_at
        datetime last_login_at
        date joined
        datetime created_at
        datetime updated_at
    }

    EMPLOYEE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "ID karyawan; mis. KMG-009"
        uuid user_id FK "nullable; UNIK per tenant (tenant_id, user_id); akun login tertaut"
        string branch_code FK "FK komposit ke BRANCH"
        string name
        string email "unik per tenant (tenant_id, email)"
        string phone
        string role "Branch Manager, Senior Cashier, Cashier, dll"
        string shift "Morning / Afternoon"
        date joined
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    DEVICE {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string branch_code FK "FK komposit ke BRANCH"
        string device_code "unik per tenant (tenant_id, device_code)"
        string name "label perangkat; mis. POS Kasir 1"
        string platform "android, ios, windows, web"
        string device_fingerprint_hash "hash sidik perangkat"
        boolean is_active
        uuid registered_by_user_id FK "FK komposit ke USER"
        datetime registered_at
        datetime last_seen_at
        datetime revoked_at
        datetime created_at
        datetime updated_at
    }

    LOGIN_SESSION {
        uuid id PK "ID sesi; token tidak disimpan di kolom ini"
        uuid tenant_id FK "WAJIB RLS"
        uuid user_id FK "FK komposit ke USER; akun yang dipilih sistem"
        string branch_code FK "nullable untuk owner; FK komposit ke BRANCH"
        uuid device_id FK "nullable; perangkat POS terdaftar; FK komposit ke DEVICE"
        string token_hash UK "UNIQUE; hash token; tidak pernah disimpan plaintext"
        string ip_address
        string device_info "ringkasan user-agent"
        datetime created_at
        datetime last_used_at
        datetime expires_at "index untuk pembersihan sesi kedaluwarsa"
        datetime revoked_at "diisi saat logout, ganti PIN, atau user dinonaktifkan"
        string revoked_reason "logout, pin_change, user_deactivated, admin, expired"
        datetime updated_at
    }

    CUSTOMER {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK
        string name
        string phone "nomor telepon sesuai input"
        string phone_normalized "hanya digit; unik per tenant (tenant_id, phone_normalized)"
        string email
        string address
        string branch_code FK "FK komposit ke BRANCH"
        string member_id "unik per tenant (tenant_id, member_id)"
        string tier "Gold member, Silver member, Member, Basic member, Non-member"
        int wallet_balance "saldo rupiah; agregat dari WALLET_TRANSACTION"
        int points "poin; agregat dari POINT_LEDGER"
        int visits
        datetime last_visit
        datetime joined
        datetime tier_since
        int total_spent "total belanja rupiah"
        string favorite_service
        string note
        datetime created_at
        datetime updated_at
    }

    SERVICE_CATEGORY {
        uuid tenant_id PK, FK "WAJIB RLS"
        string name PK "nama kategori; unik per tenant secara case-insensitive"
        int sort_order
        datetime created_at
        datetime updated_at
    }

    SERVICE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. svc-001"
        string code "unik per tenant (tenant_id, code)"
        string name
        string category_name FK "FK komposit ke SERVICE_CATEGORY"
        int price "rupiah, harga dasar"
        string unit "kg, pcs, m2, pair"
        decimal min_qty
        string turnaround
        int turnaround_days
        boolean active
        string description
        datetime created_at
        datetime updated_at
    }

    SERVICE_BRANCH_PRICE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string service_id PK, FK "FK komposit ke SERVICE"
        string branch_code PK, FK "FK komposit ke BRANCH"
        int price "rupiah, override cabang"
        datetime created_at
        datetime updated_at
    }

    MATERIAL {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. mat-detergen"
        string name
        string unit "kg, L, roll, pcs"
        decimal min_level
        int cost_per_unit "rupiah"
        decimal usage_per_week
        datetime created_at
        datetime updated_at
    }

    MATERIAL_STOCK {
        uuid tenant_id PK, FK "WAJIB RLS"
        string material_id PK, FK "FK komposit ke MATERIAL"
        string branch_code PK, FK "FK komposit ke BRANCH"
        decimal qty
        datetime created_at
        datetime updated_at
    }

    RECIPE_LINE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string service_id PK, FK "FK komposit ke SERVICE"
        string material_id PK, FK "FK komposit ke MATERIAL"
        decimal qty_per_kg
        string unit "kg, L, roll, pcs"
        datetime created_at
        datetime updated_at
    }

    ORDER {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. ORD-2494"
        string branch_code FK "FK komposit ke BRANCH"
        string customer_id FK "nullable untuk walk-in; FK komposit ke CUSTOMER"
        string shift_id FK "FK komposit ke POS_SHIFT"
        uuid created_by_user_id FK "wajib; FK komposit ke USER"
        string cashier_name "snapshot nama kasir"
        string customer_name "snapshot"
        string customer_tier "snapshot"
        string customer_phone "snapshot"
        string address
        string note
        int subtotal "rupiah"
        int discount "rupiah"
        int total "rupiah"
        string payment_method "Cash, QRIS, Debit / Transfer, Customer wallet"
        string payment_status "Paid, Unpaid"
        string stage "ProductionStage"
        int cash_received "nullable bila bukan Cash"
        int change "rupiah"
        int cashback "rupiah"
        datetime created_at
        datetime ready_at
        datetime paid_at
        datetime completed_at
        string terminal
        datetime updated_at
    }

    ORDER_ITEM {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK "surrogate key"
        string order_id FK "FK komposit ke ORDER"
        string service_id FK "FK komposit ke SERVICE"
        string name "snapshot"
        string category "snapshot"
        decimal qty
        string unit "snapshot"
        int unit_price "rupiah, snapshot"
        int total "rupiah"
        string turnaround "snapshot"
        datetime created_at
        datetime updated_at
    }

    POS_SHIFT {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. SFT-024"
        string branch_code FK "FK komposit ke BRANCH"
        uuid opened_by_user_id FK "FK komposit ke USER"
        uuid device_id FK "nullable; FK komposit ke DEVICE"
        string cashier_name "snapshot nama kasir"
        string terminal
        string label "mis. Morning shift"
        string status "Open, Closed"
        int opening_float "rupiah"
        int counted_cash "nullable sebelum tutup"
        int cash_drop "rupiah"
        datetime opened_at
        datetime ends_at
        datetime closed_at
        datetime cash_drop_time
        string drop_ref
        datetime created_at
        datetime updated_at
    }

    CASH_MOVEMENT {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string shift_id FK "FK komposit ke POS_SHIFT"
        string kind "opening, cash_sale, cash_drop, adjustment, closing"
        string label
        string sublabel
        int amount "rupiah bertanda; positif menambah kas"
        datetime occurred_at
        uuid created_by_user_id FK "FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    STOCK_MOVEMENT {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. mv-100"
        string branch_code FK "FK komposit ke BRANCH"
        string to_branch_code FK "nullable; FK komposit ke BRANCH untuk Transfer"
        string material_id FK "FK komposit ke MATERIAL"
        string transfer_id FK "nullable; FK komposit ke TRANSFER"
        string type "Stock in, Stock out, Transfer"
        decimal qty
        int unit_cost "nullable; rupiah per satuan saat pergerakan"
        string reference
        string reason "nullable; alasan stock out atau adjustment"
        string supplier "nullable; untuk stock in"
        string invoice "nullable; untuk stock in"
        string note
        uuid recorded_by_user_id FK "FK komposit ke USER"
        datetime occurred_at
        datetime created_at
        datetime updated_at
    }

    TRANSFER {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. TRF-0242"
        string from_code FK "FK komposit ke BRANCH"
        string to_code FK "FK komposit ke BRANCH"
        string status "Pending, Approved, Received, Rejected"
        uuid requested_by_user_id FK "FK komposit ke USER"
        datetime requested_at
        uuid approved_by_user_id FK "nullable; FK komposit ke USER"
        datetime approved_at
        uuid received_by_user_id FK "nullable; FK komposit ke USER"
        datetime received_at
        string note
        datetime created_at
        datetime updated_at
    }

    TRANSFER_ITEM {
        uuid tenant_id PK, FK "WAJIB RLS"
        string transfer_id PK, FK "FK komposit ke TRANSFER"
        string material_id PK, FK "FK komposit ke MATERIAL"
        decimal qty
        datetime created_at
        datetime updated_at
    }

    BRANCH_STOCK_RECORD {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. STK-0031"
        string branch_code FK "FK komposit ke BRANCH"
        string material_id FK "nullable; FK opsional ke MATERIAL (P1)"
        string material_name "snapshot teks bebas"
        decimal qty
        string unit "kg, L, pcs, roll, pack"
        int price "rupiah per satuan"
        date record_date
        string note
        uuid recorded_by_user_id FK "FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    SALARY_RECORD {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. SAL-0019"
        string branch_code FK "FK komposit ke BRANCH"
        string employee_id FK "nullable; FK opsional ke EMPLOYEE (P1)"
        string employee_name "snapshot teks bebas"
        int amount "rupiah"
        date pay_date
        string note
        uuid recorded_by_user_id FK "FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    EXPENSE {
        uuid tenant_id PK, FK "WAJIB RLS"
        string id PK "mis. EXP-001"
        string branch_code FK "nullable untuk biaya pusat; FK komposit ke BRANCH"
        string label
        string category "Rent & utilities, dst"
        int amount "rupiah"
        date expense_date
        string note
        uuid recorded_by_user_id FK "FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string employee_id FK "FK komposit ke EMPLOYEE"
        date work_date "unik per karyawan per tanggal"
        string status "Present, Late, On leave"
        datetime clock_in
        datetime clock_out
        string note
        datetime created_at
        datetime updated_at
    }

    PAYROLL_RUN {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string status "Scheduled, Approved"
        date scheduled_for
        int base_total "rupiah"
        int allowances_total "rupiah"
        int overtime_total "rupiah"
        decimal overtime_hours
        int total "rupiah"
        int employee_count
        uuid processed_by_user_id FK "nullable; FK komposit ke USER"
        datetime processed_at
        datetime created_at
        datetime updated_at
    }

    PAYROLL_ITEM {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        uuid payroll_run_id FK "FK komposit ke PAYROLL_RUN"
        string employee_id FK "FK komposit ke EMPLOYEE"
        int base_amount "rupiah"
        int allowances_amount "rupiah"
        decimal overtime_hours
        int overtime_amount "rupiah"
        int total "rupiah"
        datetime created_at
        datetime updated_at
    }

    WALLET_TRANSACTION {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string customer_id FK "FK komposit ke CUSTOMER"
        string order_id FK "nullable; FK komposit ke ORDER"
        string type "topup, payment, cashback, refund, adjustment"
        int amount "rupiah bertanda"
        int balance_after "saldo setelah transaksi"
        string note
        uuid created_by_user_id FK "nullable; FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    POINT_LEDGER {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        string customer_id FK "FK komposit ke CUSTOMER"
        string order_id FK "nullable; FK komposit ke ORDER"
        int delta "poin bertanda"
        string reason "order_earn, redemption, adjustment"
        int balance_after "poin setelah transaksi"
        uuid created_by_user_id FK "nullable; FK komposit ke USER"
        datetime created_at
        datetime updated_at
    }

    AUDIT_LOG {
        uuid tenant_id PK, FK "WAJIB RLS"
        uuid id PK
        uuid actor_user_id FK "nullable untuk aksi sistem; FK komposit ke USER"
        string actor_type "user, system"
        string action "contoh order.checkout, price.update, pin.reset"
        string entity_type "contoh ORDER, SERVICE, BRANCH"
        string entity_id
        json before_data
        json after_data
        string ip_address
        string request_id
        datetime created_at
        datetime updated_at
    }

    COUNTER {
        uuid tenant_id PK, FK "WAJIB RLS"
        string name PK "order, stock_record, salary_record, transfer, expense, service, movement, customer"
        int value "nilai terakhir yang dipakai"
        datetime created_at
        datetime updated_at
    }
```

---

## 2. Ringkasan Entitas

| Kelompok | Entitas | Sumber di kode | Keterangan |
|---|---|---|---|
| Platform | TENANT | *(baru, multi-tenant)* | Root tenant; anchor RLS; menyimpan profil ringkas & logo bisnis. |
| Platform | TENANT_SUBSCRIPTION | *(baru)* | Riwayat paket langganan & batas pemakaian tenant. |
| Platform | PERMISSION | `PERMISSION_DEFINITIONS` | Katalog permission global (23 key); referensi platform. |
| Pengaturan | SETTINGS | `OwnerSettings` | Satu baris per tenant: profil bisnis, notifikasi, preferensi inventaris. |
| Akses | ROLE, ROLE_PERMISSION | `RolePermission`, `constants/access.ts` | Peran per tenant & matriks permission. |
| Akses | USER | `SessionUser` | Akun login (owner & karyawan); PIN pribadi hanya untuk owner. |
| Akses | LOGIN_SESSION | *(baru)* | Sesi login yang terikat ke user/tenant/cabang/perangkat; token disimpan sebagai hash. |
| Akses | DEVICE | *(baru)* | Perangkat POS terdaftar per cabang untuk mitigasi login PIN cabang bersama. |
| SDM | EMPLOYEE | `Employee` | Data HR karyawan; opsional tertaut ke satu akun USER. |
| SDM | ATTENDANCE | `Employee.todayStatus/clockIn` | Riwayat absensi harian per karyawan (P1). |
| Master | BRANCH | `Branch` | Cabang; PIN cabang disimpan sebagai hash; logo cabang opsional. |
| Master | CUSTOMER | `Customer` | Pelanggan, saldo wallet, poin, tier; unik per tenant. |
| Master | SERVICE_CATEGORY | `GET /services/categories` | Master kategori layanan per tenant. |
| Master | SERVICE | `LaundryService` | Layanan, harga dasar, satuan, turnaround, status aktif. |
| Master | SERVICE_BRANCH_PRICE | `branchOverrides` | Harga khusus per cabang. |
| Master | MATERIAL | `Material` | Bahan baku & biaya per satuan. |
| Master | RECIPE_LINE | `RecipeLine` | Komposisi bahan per layanan. |
| Transaksi | ORDER, ORDER_ITEM | `Order`, `OrderItem` | Tiket & baris layanan dengan snapshot harga/nama. |
| Kas | POS_SHIFT | `PosShiftSummary` | Shift kasir; `expected_cash` tidak disimpan, dihitung dari ORDER & CASH_MOVEMENT. |
| Kas | CASH_MOVEMENT | `cashMovements` | Mutasi kas dalam shift dengan jenis (`kind`). |
| Stok | MATERIAL_STOCK | `Material.stock` | Stok bahan per cabang. |
| Stok | STOCK_MOVEMENT | `StockMovement` | Riwayat pergerakan stok; terhubung ke transfer, alasan, supplier, invoice. |
| Stok | TRANSFER, TRANSFER_ITEM | `Transfer`, `TransferItem` | Transfer antar cabang dengan alur status. |
| Owner | BRANCH_STOCK_RECORD | `BranchStockRecord` | Buku pencatatan stok Owner; FK opsional ke MATERIAL (P1). |
| Owner | SALARY_RECORD | `SalaryRecord` | Buku pencatatan gaji Owner; FK opsional ke EMPLOYEE (P1). |
| Owner | EXPENSE | `RecordedExpense` | Biaya operasional per cabang atau pusat; memiliki `created_at`. |
| Owner | PAYROLL_RUN, PAYROLL_ITEM | `PayrollState` | Proses payroll beserta rincian per karyawan. |
| Owner | AUDIT_LOG | *(baru)* | Jejak audit perubahan penting (siapa, apa, kapan, sebelum/sesudah). |
| Owner | COUNTER | *(baru)* | Generator ID human-readable per tenant. |
| Keuangan pelanggan | WALLET_TRANSACTION, POINT_LEDGER | `Customer.walletBalance/points` | Buku besar mutasi saldo & poin pelanggan. |

---

## 3. Relasi Penting

1. **Multi-tenant.** `TENANT` adalah root semua data bisnis. Setiap entitas bisnis memiliki `tenant_id` (FK ke `TENANT`) dan wajib RLS. `TENANT_SUBSCRIPTION` mencatat riwayat langganan; `SETTINGS` tepat satu baris per tenant.
2. **Cabang dalam tenant.** `BRANCH` ber-PK komposit `(tenant_id, branch_code)`; kode cabang unik per tenant. Semua relasi ke cabang memakai FK komposit `(tenant_id, branch_code)`.
3. **Akun vs karyawan.** `USER` adalah akun login (owner & karyawan). `EMPLOYEE` menyimpan data HR. `EMPLOYEE.user_id` adalah FK unik nullable ke `USER`: satu akun maksimal tertaut ke satu karyawan; karyawan boleh belum punya akun; owner tidak punya baris EMPLOYEE. `BRANCH |o--o{ USER` karena owner tidak terikat cabang (`USER.branch_code` nullable).
4. **Login 1 langkah (kasir).** Kasir memasukkan kode cabang + PIN cabang. Sistem memverifikasi `BRANCH.branch_pin_hash`, lalu otomatis memilih akun `USER` aktif yang tertaut ke `EMPLOYEE` aktif bercabang sama dan berperan kasir. Sesi `LOGIN_SESSION` mencatat user hasil pemilihan otomatis, cabang, dan perangkat (jika ada). Risiko & mitigasi dijelaskan di bagian 6.
5. **Sesi & revoke.** `LOGIN_SESSION.token_hash` unik; index pada `expires_at`. Sesi di-revoke (`revoked_at` terisi) saat logout, ganti PIN (cabang atau pribadi), atau user dinonaktifkan (`USER.is_active = false`). `LOGIN_SESSION.id` adalah PK surrogate; token asli tidak pernah disimpan.
6. **PIN cabang.** `BRANCH.branch_pin_hash` hanya menyimpan hash. Tidak ada API yang mengembalikan PIN. `pin_updated_by_user_id` + `pin_updated_at` menyimpan siapa dan kapan PIN terakhir diatur sehingga Pengaturan dapat menampilkan status "diatur oleh X pada tanggal Y".
7. **Perangkat terdaftar.** `DEVICE` terdaftar per cabang (`BRANCH ||--o{ DEVICE`); `LOGIN_SESSION.device_id` dan `POS_SHIFT.device_id` merujuk perangkat terdaftar. Perangkat yang tidak aktif/dicabut tidak boleh dipakai login atau operasi POS.
8. **Pelanggan opsional pada order.** `ORDER.customer_id` null untuk walk-in; nama, tier, dan telepon menjadi snapshot. `ORDER.created_by_user_id` wajib; `ORDER.cashier_name` dan `POS_SHIFT.cashier_name` snapshot nama.
9. **Order & item.** Satu order memiliki satu atau lebih `ORDER_ITEM`; harga, nama, kategori, dan turnaround di-snapshot.
10. **Harga efektif.** `SERVICE_BRANCH_PRICE` dipakai bila ada; jika tidak, `SERVICE.price`. `SERVICE.category_name` kini FK ke `SERVICE_CATEGORY`.
11. **Stok.** `MATERIAL_STOCK` menyimpan stok per bahan per cabang; perubahan melalui `STOCK_MOVEMENT` (stock in/out/adjust/transfer). `STOCK_MOVEMENT.transfer_id` menghubungkan mutasi ke `TRANSFER`; `reason`, `supplier`, `invoice`, `unit_cost` tersedia.
12. **Transfer.** Satu transfer memiliki satu atau lebih `TRANSFER_ITEM`; status `Pending → Approved → Received` atau `Pending → Rejected`. Stok berpindah saat `Received` (sesuai perilaku mock; lihat Pertanyaan Terbuka).
13. **Shift & kas.** Setiap order dicatat pada satu `POS_SHIFT` yang dibuka satu `USER`. Satu cabang hanya boleh punya satu shift `Open` (partial unique index). `expected_cash` **tidak disimpan**; nilainya dihitung dari `opening_float` + total `ORDER` tunai lunas pada shift + mutasi kas non-penjualan pada `CASH_MOVEMENT`.
14. **Wallet & poin.** `CUSTOMER.wallet_balance` dan `points` adalah agregat; setiap perubahan wajib melalui `WALLET_TRANSACTION` / `POINT_LEDGER` dengan `balance_after` dan `order_id` bila terkait transaksi.
15. **Payroll & absensi.** `PAYROLL_RUN` memiliki `PAYROLL_ITEM` per karyawan; `ATTENDANCE` menyimpan absensi harian unik per karyawan per tanggal. `SALARY_RECORD` adalah buku pencatatan gaji Owner dan dapat direkonsiliasi ke `EMPLOYEE` melalui `employee_id` (opsional, P1).
16. **Audit.** `AUDIT_LOG` mencatat aktor (user atau sistem), aksi, entitas, data sebelum/sesudah, IP, dan request id untuk perubahan penting (checkout, pembayaran, stok, harga, PIN, role, settings, payroll).
17. **Counter ID.** `COUNTER` per tenant menghasilkan ID berurutan: `ORD-`, `STK-`, `SAL-`, `TRF-`, `EXP-`, `svc-`, `mv-`.

---

## 4. Multi-Tenant, Unique Key, FK Komposit, dan RLS

### 4.1 Unique key per tenant (wajib)

| Tabel | Unique key | Keterangan |
|---|---|---|
| BRANCH | `(tenant_id, branch_code)` | PK komposit; kode cabang unik dalam tenant. |
| USER | `(tenant_id, staff_id)` | Staff ID unik dalam tenant. |
| SERVICE | `(tenant_id, services.code)` | Kode layanan unik dalam tenant. |
| CUSTOMER | `(tenant_id, customers.phone_normalized)` | Nomor telepon ternormalisasi unik dalam tenant. |

Unique key tambahan:

| Tabel | Unique key |
|---|---|
| TENANT | `slug` (global) |
| SETTINGS | `tenant_id` (PK; satu baris per tenant) |
| ROLE | `(tenant_id, key)` |
| ROLE_PERMISSION | `(tenant_id, role_key, permission_key)` |
| USER | `(tenant_id, id)`, `(tenant_id, email)` |
| EMPLOYEE | `(tenant_id, id)`, `(tenant_id, user_id)` (partial/unique nullable), `(tenant_id, email)` |
| DEVICE | `(tenant_id, id)`, `(tenant_id, device_code)` |
| LOGIN_SESSION | `token_hash` (global unique; token acak 256-bit) |
| CUSTOMER | `(tenant_id, id)`, `(tenant_id, member_id)` |
| SERVICE_CATEGORY | `(tenant_id, name)` (case-insensitive via index `lower(name)`) |
| SERVICE_BRANCH_PRICE | `(tenant_id, service_id, branch_code)` |
| MATERIAL | `(tenant_id, id)` |
| MATERIAL_STOCK | `(tenant_id, material_id, branch_code)` |
| RECIPE_LINE | `(tenant_id, service_id, material_id)` |
| ORDER | `(tenant_id, id)` |
| ORDER_ITEM | `(tenant_id, id)` |
| POS_SHIFT | `(tenant_id, id)`; partial unique `(tenant_id, branch_code) WHERE status = 'Open'` |
| CASH_MOVEMENT | `(tenant_id, id)` |
| STOCK_MOVEMENT | `(tenant_id, id)` |
| TRANSFER | `(tenant_id, id)` |
| TRANSFER_ITEM | `(tenant_id, transfer_id, material_id)` |
| BRANCH_STOCK_RECORD | `(tenant_id, id)` |
| SALARY_RECORD | `(tenant_id, id)` |
| EXPENSE | `(tenant_id, id)` |
| ATTENDANCE | `(tenant_id, id)`, `(tenant_id, employee_id, work_date)` |
| PAYROLL_RUN | `(tenant_id, id)` |
| PAYROLL_ITEM | `(tenant_id, id)`, `(tenant_id, payroll_run_id, employee_id)` |
| WALLET_TRANSACTION | `(tenant_id, id)` |
| POINT_LEDGER | `(tenant_id, id)` |
| AUDIT_LOG | `(tenant_id, id)` |
| COUNTER | `(tenant_id, name)` |
| TENANT_SUBSCRIPTION | `(tenant_id, id)` |

> Catatan: tabel ber-PK komposit `(tenant_id, <local_key>)` sudah memenuhi keunikan pasangan tersebut. Tabel dengan `id` surrogate tetap memiliki `UNIQUE (tenant_id, id)` agar dapat dirujuk FK komposit.

### 4.2 Foreign key komposit dengan `tenant_id`

Semua FK antarentitas bisnis adalah komposit dan menyertakan `tenant_id`, sehingga baris tidak dapat merujuk data tenant lain. Pola: `(tenant_id, <fk_column>) → <TABLE>(tenant_id, <pk_or_unique>)`. Khusus FK ke katalog global: `ROLE_PERMISSION.permission_key → PERMISSION(key)` (tanpa `tenant_id`).

Contoh pemetaan:

| Anak | FK komposit | Induk |
|---|---|---|
| USER | `(tenant_id, branch_code)` | `BRANCH(tenant_id, branch_code)` |
| USER | `(tenant_id, role_key)` | `ROLE(tenant_id, key)` |
| EMPLOYEE | `(tenant_id, user_id)` | `USER(tenant_id, id)` |
| EMPLOYEE | `(tenant_id, branch_code)` | `BRANCH(tenant_id, branch_code)` |
| DEVICE | `(tenant_id, branch_code)`, `(tenant_id, registered_by_user_id)` | `BRANCH`, `USER` |
| LOGIN_SESSION | `(tenant_id, user_id)`, `(tenant_id, branch_code)`, `(tenant_id, device_id)` | `USER`, `BRANCH`, `DEVICE` |
| ORDER | `(tenant_id, branch_code)`, `(tenant_id, customer_id)`, `(tenant_id, shift_id)`, `(tenant_id, created_by_user_id)` | `BRANCH`, `CUSTOMER`, `POS_SHIFT`, `USER` |
| ORDER_ITEM | `(tenant_id, order_id)`, `(tenant_id, service_id)` | `ORDER`, `SERVICE` |
| POS_SHIFT | `(tenant_id, branch_code)`, `(tenant_id, opened_by_user_id)`, `(tenant_id, device_id)` | `BRANCH`, `USER`, `DEVICE` |
| CASH_MOVEMENT | `(tenant_id, shift_id)`, `(tenant_id, created_by_user_id)` | `POS_SHIFT`, `USER` |
| STOCK_MOVEMENT | `(tenant_id, branch_code)`, `(tenant_id, to_branch_code)`, `(tenant_id, material_id)`, `(tenant_id, transfer_id)`, `(tenant_id, recorded_by_user_id)` | `BRANCH` (dua peran), `MATERIAL`, `TRANSFER`, `USER` |
| TRANSFER | `(tenant_id, from_code)`, `(tenant_id, to_code)`, `(tenant_id, requested_by_user_id)`, `(tenant_id, approved_by_user_id)`, `(tenant_id, received_by_user_id)` | `BRANCH`, `USER` |
| BRANCH_STOCK_RECORD | `(tenant_id, branch_code)`, `(tenant_id, material_id)`, `(tenant_id, recorded_by_user_id)` | `BRANCH`, `MATERIAL` (nullable), `USER` |
| SALARY_RECORD | `(tenant_id, branch_code)`, `(tenant_id, employee_id)`, `(tenant_id, recorded_by_user_id)` | `BRANCH`, `EMPLOYEE` (nullable), `USER` |
| PAYROLL_ITEM | `(tenant_id, payroll_run_id)`, `(tenant_id, employee_id)` | `PAYROLL_RUN`, `EMPLOYEE` |
| WALLET_TRANSACTION / POINT_LEDGER | `(tenant_id, customer_id)`, `(tenant_id, order_id)` | `CUSTOMER`, `ORDER` (nullable) |
| lainnya | lihat atribut `FK` pada diagram | — |

**Aturan:** hapus data anak → `ON DELETE CASCADE` untuk item murni (order_items, recipe_lines, transfer_items, cash_movements, payroll_items, service_branch_prices, material_stock); `ON DELETE RESTRICT` untuk master yang dirujuk transaksi (branch, service, material, employee, user); `ON DELETE SET NULL` untuk relasi opsional (orders.customer_id, orders.shift_id tidak di-null karena wajib, stock_movement.transfer_id, branch_stock_record.material_id, salary_record.employee_id, expense.branch_code).

### 4.3 Kolom wajib RLS

Kolom **`tenant_id`** pada seluruh tabel berikut wajib RLS (ditandai "WAJIB RLS" di diagram):

`TENANT_SUBSCRIPTION`, `SETTINGS`, `ROLE`, `ROLE_PERMISSION`, `BRANCH`, `USER`, `EMPLOYEE`, `DEVICE`, `LOGIN_SESSION`, `CUSTOMER`, `SERVICE_CATEGORY`, `SERVICE`, `SERVICE_BRANCH_PRICE`, `MATERIAL`, `MATERIAL_STOCK`, `RECIPE_LINE`, `ORDER`, `ORDER_ITEM`, `POS_SHIFT`, `CASH_MOVEMENT`, `STOCK_MOVEMENT`, `TRANSFER`, `TRANSFER_ITEM`, `BRANCH_STOCK_RECORD`, `SALARY_RECORD`, `EXPENSE`, `ATTENDANCE`, `PAYROLL_RUN`, `PAYROLL_ITEM`, `WALLET_TRANSACTION`, `POINT_LEDGER`, `AUDIT_LOG`, `COUNTER`.

- **TENANT** sendiri: RLS `id = current_setting('app.tenant_id')::uuid` (tenant hanya melihat barisnya sendiri).
- **PERMISSION**: katalog platform global, tanpa `tenant_id`; hanya `SELECT` untuk role aplikasi (tidak perlu RLS, atau RLS `USING (true)` dengan policy read-only).
- **Kebijakan standar:** `USING (tenant_id = current_setting('app.tenant_id')::uuid)` dan `WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid)`.
- **Konteks aplikasi:** setiap request/transaksi menetapkan `SET LOCAL app.tenant_id = '<uuid>'` sebelum query; role database aplikasi `atasi_app` tidak memiliki `BYPASSRLS`. Migrasi/seed/pekerjaan sistem memakai role terpisah.
- **Catatan:** `LOGIN_SESSION` dan query login publik (mencari tenant dari kode cabang) memakai fungsi/role khusus yang aman (security definer) karena `tenant_id` belum diketahui sebelum login.

---

## 5. Index & Partial Unique Penting

| Tabel | Index / constraint | Tujuan |
|---|---|---|
| LOGIN_SESSION | `UNIQUE (token_hash)`; `INDEX (expires_at)`; `INDEX (tenant_id, user_id)` | Lookup sesi cepat, pembersihan sesi kedaluwarsa, daftar sesi user. |
| POS_SHIFT | `CREATE UNIQUE INDEX ... ON pos_shifts (tenant_id, branch_code) WHERE status = 'Open'` | Menjamin satu shift terbuka per cabang per tenant. |
| POS_SHIFT | `INDEX (tenant_id, branch_code, opened_at)` | Riwayat shift cabang. |
| ORDER | `INDEX (tenant_id, branch_code, created_at)`, `INDEX (tenant_id, paid_at)`, `INDEX (tenant_id, stage)`, `INDEX (tenant_id, shift_id)` | Dasbor, laporan, papan produksi, rekap shift. |
| ORDER_ITEM | `INDEX (tenant_id, order_id)`, `INDEX (tenant_id, service_id)` | Detail order & bauran layanan. |
| STOCK_MOVEMENT | `INDEX (tenant_id, branch_code, occurred_at)`, `INDEX (tenant_id, material_id)`, `INDEX (tenant_id, transfer_id)` | Riwayat stok & transfer. |
| EXPENSE | `INDEX (tenant_id, expense_date)`, `INDEX (tenant_id, branch_code)` | Laporan keuangan. |
| BRANCH_STOCK_RECORD | `INDEX (tenant_id, branch_code, record_date)` | Buku stok Owner per rentang tanggal. |
| SALARY_RECORD | `INDEX (tenant_id, branch_code, pay_date)` | Buku gaji Owner. |
| AUDIT_LOG | `INDEX (tenant_id, entity_type, entity_id)`, `INDEX (tenant_id, created_at)` | Penelusuran audit. |
| ATTENDANCE | `UNIQUE (tenant_id, employee_id, work_date)` | Satu absensi per karyawan per hari. |
| PAYROLL_ITEM | `UNIQUE (tenant_id, payroll_run_id, employee_id)` | Satu baris per karyawan per run. |
| CUSTOMER | `UNIQUE (tenant_id, phone_normalized)`, `UNIQUE (tenant_id, member_id)` | Cegah duplikasi pelanggan. |
| SERVICE_CATEGORY | `UNIQUE (tenant_id, lower(name))` (expression index) | Kategori unik case-insensitive per tenant. |
| TENANT | `UNIQUE (slug)` | Identitas tenant global. |
| WALLET_TRANSACTION / POINT_LEDGER | `INDEX (tenant_id, customer_id, created_at)` | Riwayat mutasi pelanggan. |

---

## 6. Catatan Desain

- **Login 1 langkah (owner & kasir).** Owner masuk dengan `staff_id` + PIN pribadi (`USER.pin_hash`); kasir masuk dengan kode cabang + PIN cabang. Ini selaras dengan PRD §6.1. Untuk kasir, sistem memverifikasi `BRANCH.branch_pin_hash` lalu memilih otomatis akun `USER` aktif yang tertaut ke `EMPLOYEE` aktif di cabang tersebut (peran kasir). Tidak ada langkah kedua pemilihan akun. *(Catatan: PIN cabang bersama bertentangan dengan PRD §9 yang menyatakan PIN dimiliki per pengguna; **perlu sinkron dengan PRD**.)*
- **Risiko audit lemah login kasir.** Karena PIN dipakai bersama dan akun dipilih otomatis, siapa pun yang mengetahui PIN cabang dapat bertindak sebagai akun terpilih; log tidak membuktikan orang fisik di depan terminal. Mitigasi yang dirancang: (a) **rate limit PIN per cabang dan per IP** (mis. maksimum percobaan gagal per menit + lockout sementara) dan mencatat percobaan login gagal; (b) **perangkat POS terdaftar** — login dan operasi POS hanya dari `DEVICE` aktif milik cabang tersebut (`LOGIN_SESSION.device_id`, `POS_SHIFT.device_id`); perangkat liar/tercabut ditolak dan dicatat; (c) rotasi PIN cabang berkala; (d) sesi berumur pendek (`expires_at`) dan revoke saat ganti PIN/user nonaktif; (e) audit `last_login_at`, IP, perangkat; (f) opsi jangka panjang: PIN pribadi sebagai langkah kedua. Catatan: frontend saat ini belum mengirim identitas perangkat dan belum punya langkah kedua, sehingga mitigasi perangkat membutuhkan penyesuaian kontrak/klien. *(perlu sinkron dengan PRD §9)*
- **PIN cabang tidak pernah ditampilkan.** Hanya `branch_pin_hash` yang disimpan; API tidak mengembalikan PIN (hash maupun plaintext). Untuk Pengaturan → Cabang, backend mengembalikan status `{ pin_updated_by: { user_id, name }, pin_updated_at }` agar UI menampilkan **"diatur oleh {nama} pada {tanggal}"**. Operasi yang tersedia hanya reset/set PIN (dengan hak `settings.manage`), bukan membaca PIN. Catatan: frontend saat ini masih membaca `branch.pin` untuk ditampilkan sehingga perlu disesuaikan bila backend mengikuti aturan ini.
- **Owner tanpa cabang.** `USER.branch_code` nullable untuk owner; relasi `BRANCH |o--o{ USER` (nol atau satu cabang per user). `USER.role` = `owner`/`employee` (jenis sesi); `USER.role_key` = peran granular (`owner`, `branch_manager`, `senior_cashier`, `cashier`). Keduanya harus konsisten (owner ↔ role_key `owner`; employee ↔ role_key non-owner); usulkan CHECK constraint atau trigger.
- **USER vs EMPLOYEE.** `USER` adalah identitas login; `EMPLOYEE` adalah data HR (cabang, jabatan, shift, tanggal bergabung, status aktif). `EMPLOYEE.user_id` unik nullable: satu akun maksimal untuk satu karyawan; satu karyawan maksimal satu akun; akun tanpa employee hanya untuk owner. Akun karyawan baru harus dibuat bertransaksi bersama baris employee. Data absensi tidak lagi disimpan di `EMPLOYEE`.
- **Perangkat POS (`DEVICE`).** Terdaftar per cabang, memiliki `device_code` unik per tenant dan `device_fingerprint_hash`. Registrasi dilakukan owner/manager (`registered_by_user_id`), dapat dicabut (`revoked_at`, `is_active=false`). Login kasir dan pembukaan shift sebaiknya mensyaratkan `device_id` valid; jika `device_id` null, kebijakan (tolak atau izinkan sementara) ditentukan di backend. *(Asumsi: mitigasi perangkat belum menjadi bagian UI saat ini.)*
- **Token sesi.** Token acak 256-bit (opaque) diberikan ke klien; database hanya menyimpan `token_hash` (SHA-256) dan `LOGIN_SESSION.id` adalah PK surrogate. Token tidak pernah sama dengan ID user. Jika PRD tetap menuntut token bertanda tangan (JWT), gunakan JWT dengan `jti` yang direferensikan ke `LOGIN_SESSION` untuk revoke. *(perlu sinkron dengan PRD §9)*
- **Aturan revoke sesi.** `revoked_at` diisi + `revoked_reason` ketika: (1) logout; (2) ganti PIN cabang (semua sesi karyawan cabang tersebut di-revoke) atau ganti PIN pribadi owner (semua sesi owner di-revoke); (3) user dinonaktifkan (`USER.is_active=false`); (4) admin mencabut sesi; (5) sesi kedaluwarsa (`expires_at`). Sesi yang sudah di-revoke tidak boleh dipakai.
- **Multi-tenant & RLS.** Setiap tabel bisnis wajib `tenant_id`; RLS ditegakkan di PostgreSQL untuk mencegah kebocoran lintas tenant meskipun terjadi bug query. `TENANT_SUBSCRIPTION` mencatat riwayat paket; `SETTINGS` satu baris per tenant. PRD §13.7 masih menanyakan multi-tenant; ERD v0.3 memilih multi-tenant. *(perlu sinkron dengan PRD)*
- **`expected_cash` dihitung, bukan disimpan.** `POS_SHIFT` tidak memiliki kolom `expected_cash`. Nilainya dihitung saat read/tutup shift:
  `expected_cash = opening_float + SUM(ORDER.total WHERE payment_method = 'Cash' AND payment_status = 'Paid' AND shift_id = shift) + SUM(CASH_MOVEMENT.amount WHERE kind IN ('cash_drop','adjustment') AND shift_id = shift)`.
  `CASH_MOVEMENT.amount` bertanda (positif menambah kas, negatif mengurangi). Baris `CASH_MOVEMENT` dengan `kind = 'opening'`, `'cash_sale'`, atau `'closing'` adalah cermin audit dan tidak dihitung dua kali dalam rumus.
- **CASH_MOVEMENT.kind.** Nilai: `opening`, `cash_sale`, `cash_drop`, `adjustment`, `closing`. Setiap mutasi memiliki pelaku (`created_by_user_id`) dan waktu (`occurred_at`).
- **Satu shift Open per cabang.** Ditegakkan dengan partial unique index `(tenant_id, branch_code) WHERE status = 'Open'`; membuka shift kedua ditolak `409 SHIFT_OPEN`.
- **Counter & format ID.** `COUNTER` per tenant; naik atomik dalam transaksi. Format: `ORD-{n}`, `STK-{n}`, `SAL-{n}`, `TRF-{n}`, `EXP-{n}`, `svc-{n}`, `mv-{n}`, `memberId = {branch_code}-C-{n}`.
- **Snapshot transaksi.** ORDER menyimpan `cashier_name`, `customer_name`, `customer_tier`, `customer_phone`; ORDER_ITEM menyimpan `name`, `category`, `unit_price`, `total`, `turnaround`. Nama pelanggan/layanan tetap terbaca walau master berubah.
- **Uang & kuantitas.** Semua nominal integer rupiah (dibulatkan `Math.round`); kuantitas decimal dengan pembulatan 0,5 untuk kg/m² dan 1 untuk pcs/pair. `expected_cash`, `payroll_*`, `wallet_*` dalam rupiah; serializer API mengonversi field `*Jt` yang diharapkan frontend.
- **Waktu.** Simpan `timestamptz(3)` (UTC) untuk kejadian dan `date` untuk tanggal kalender; API mengeluarkan ISO `+07:00` (Asia/Jakarta). `created_at` dan `updated_at` ada di semua tabel; `updated_at` diisi otomatis.
- **Logo.** `TENANT.logo_url` (logo utama bisnis) dan `BRANCH.logo_url` (opsional, override per cabang). Penyimpanan file di object storage; FE saat ini menyimpan logo di localStorage sebagai data URL — integrasi memerlukan keputusan/penyesuaian.
- **Audit log.** `AUDIT_LOG` bersifat append-only dan mencatat aksi penting: perubahan harga/layanan, PIN cabang, role & permission, settings, order (checkout/pay/stage), stok/transfer, pengeluaran, payroll, pelanggan (saldo/poin). `before_data`/`after_data` JSON; jangan menyimpan PIN/token di sini.
- **Buku stok & gaji Owner vs stok/payroll utama.** `BRANCH_STOCK_RECORD` dan `SALARY_RECORD` adalah buku pencatatan Owner. `material_id` dan `employee_id` bersifat nullable + snapshot nama; bila terisi, keduanya dapat direkonsiliasi ke `MATERIAL`/`EMPLOYEE`. Keputusan apakah pencatatan stok menambah `MATERIAL_STOCK` dan apakah gaji membentuk payroll run masih terbuka.
- **Valuasi stok.** `MATERIAL.cost_per_unit` dan `STOCK_MOVEMENT.unit_cost`/`BRANCH_STOCK_RECORD.price` dapat berbeda; metode valuasi resmi (biaya rata-rata bergerak / FIFO / harga terakhir) harus ditetapkan sebelum implementasi laporan.
- **Peran & permission.** `ROLE` dan `ROLE_PERMISSION` per tenant, `PERMISSION` katalog global. `owner` selalu `locked = true` dan seluruh permission `allowed = true`. Jumlah anggota role dihitung dari `USER`, tidak disimpan.
- **`ORDER_ITEM.id`.** Surrogate key agar item dapat dirujuk/diedit; frontend tidak membutuhkannya tetapi aman bila disertakan.
- **`EMPLOYEE.today_status`/`clock_in` dihapus.** Status harian dipindah ke `ATTENDANCE`; tampilan "hari ini" dihitung dari `ATTENDANCE` tanggal berjalan (zona Asia/Jakarta).
- **`SALARY_RECORD` vs `PAYROLL_RUN`.** Keduanya tetap ada; payroll run memiliki item per karyawan. Integrasi otomatis antara keduanya belum ditetapkan.
- **Sinkronisasi PRD.** PRD masih perlu diselaraskan untuk: PIN per pengguna vs PIN cabang (§9), token bertanda tangan vs token opaque (§9), multi-tenant (§13.7), rincian payroll & absensi, serta kontrak API. *(perlu sinkron dengan PRD)*

---

## 7. Perubahan v0.2 → v0.3

- Menambahkan **TENANT**, **TENANT_SUBSCRIPTION**, `tenant_id` di semua entitas bisnis, unique key per tenant, FK komposit, dan kebijakan RLS.
- Menambahkan **DEVICE** dan relasi ke BRANCH, LOGIN_SESSION, POS_SHIFT.
- Login disederhanakan menjadi **1 langkah** (kode cabang + PIN cabang → sistem memilih akun otomatis) dengan dokumentasi risiko audit & mitigasi; `LOGIN_SESSION` diberi `token_hash UK`, `device_id`, `revoked_reason`, index `expires_at`, dan aturan revoke.
- **BRANCH** memakai `branch_pin_hash`, `pin_updated_by_user_id`, `pin_updated_at`; PIN tidak pernah ditampilkan.
- **EMPLOYEE** mendapat `user_id` unik nullable; kolom absensi harian dipindah ke **ATTENDANCE**; **USER** dipisahkan sebagai akun login.
- Menambahkan entitas P0: **SERVICE_CATEGORY**, **COUNTER**, **AUDIT_LOG**, `CASH_MOVEMENT.kind`, partial unique index shift Open, `EXPENSE.created_at`; `expected_cash` dihapus dari POS_SHIFT dan diberi rumus.
- Menambahkan entitas P1: **ATTENDANCE**, **PAYROLL_ITEM**, **WALLET_TRANSACTION**, **POINT_LEDGER**; FK opsional `BRANCH_STOCK_RECORD.material_id` dan `SALARY_RECORD.employee_id`; logo di TENANT/BRANCH; `created_at` + `updated_at` di semua tabel.
- Menambahkan `STOCK_MOVEMENT.transfer_id`, `unit_cost`, `reason`, `supplier`, `invoice`; `POS_SHIFT.device_id`, `label`, `cash_drop_time`; `ORDER.created_by_user_id` wajib + `cashier_name`.
- Memperbaiki kardinalitas `BRANCH |o--o{ USER` untuk owner tanpa cabang.
- Memperbarui ringkasan entitas, relasi penting, catatan desain, dan pertanyaan terbuka.

---

## 8. Pertanyaan Terbuka

1. **Perangkat POS:** bagaimana identitas perangkat dikirim klien (header khusus, device code saat registrasi, atau fingerprint)? Apakah login/checkout wajib dari `DEVICE` terdaftar sejak fase pertama, mengingat frontend belum mengirim identitas perangkat?
2. **Rate limit PIN cabang:** berapa batas percobaan gagal per cabang dan per IP, durasi lockout, dan apakah lockout per cabang atau per IP? *(Asumsi: angka konkret ditetapkan tim backend/keamanan.)*
3. **PIN pribadi langkah kedua:** apakah risiko pemilihan akun otomatis dapat diterima, atau akan ditambahkan PIN pribadi karyawan sebagai langkah kedua di fase berikutnya?
4. **Rotasi PIN cabang:** seberapa sering dan siapa yang berwenang (owner saja atau branch manager)? Bagaimana notifikasi/perubahan sesi?
5. **Langganan:** paket apa saja, apakah `max_branches`/`max_users` ditegakkan di aplikasi, dan apa yang terjadi saat langganan `expired`/`past_due`?
6. **RLS & role database:** role aplikasi (`atasi_app`) tanpa `BYPASSRLS`; role migrasi/seed terpisah — disetujui? Bagaimana query login publik (mencari tenant dari kode cabang) diimplementasikan tanpa membuka RLS?
7. **TENANT & data seed:** apakah seed demo membuat satu tenant contoh? Apakah ID demo (`ORD-2493`, `ORD-2487`, `svc-001`, kode cabang `KMG`) dipertahankan di dalam tenant tersebut?
8. **Owner login & ganti PIN:** apakah `POST /auth/pin` hanya untuk owner, atau karyawan juga dapat mengganti PIN pribadi bila langkah kedua diaktifkan?
9. **Payroll & gaji Owner:** apakah `PAYROLL_RUN` dibuat dari `SALARY_RECORD` atau input terpisah? Apakah payroll otomatis membuat jurnal/pengeluaran?
10. **Stok Owner vs stok utama:** apakah `BRANCH_STOCK_RECORD` menambah `MATERIAL_STOCK`/`STOCK_MOVEMENT`, atau tetap buku terpisah? Metode valuasi stok yang dipakai?
11. **Transfer:** stok berpindah pada `Approved` (PRD) atau `Received` (mock/frontend)? Siapa yang boleh membuat/menerima transfer (owner, branch manager, sistem)?
12. **Logo:** disimpan di object storage (URL) atau database? Apakah frontend akan diubah dari localStorage ke unggah server?
13. **Diskon, pickup fee, dan poin:** apakah masuk fase ini? Bagaimana aturan perolehan/penukaran poin dan kenaikan tier?
14. **`MATERIAL` global vs per cabang:** apakah `min_level`/`usage_per_week` tetap global atau bisa berbeda per cabang?
15. **Riwayat stage & penghapusan data:** apakah perlu `ORDER_STAGE_HISTORY`, soft delete, dan kebijakan retensi audit?
16. **WhatsApp & notifikasi:** tetap hanya toggle pengaturan pada fase ini (di luar lingkup pengiriman nyata)?
17. **Sinkronisasi PRD:** PRD perlu diperbarui untuk keputusan PIN cabang bersama, token opaque/hash, multi-tenant, dan kontrak API aktual. *(perlu sinkron dengan PRD)*
