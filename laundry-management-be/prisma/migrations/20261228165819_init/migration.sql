-- CreateEnum
CREATE TYPE "SessionRole" AS ENUM ('owner', 'employee');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('Present', 'Late', 'On leave');

-- CreateEnum
CREATE TYPE "MembershipTier" AS ENUM ('Gold member', 'Silver member', 'Member', 'Basic member', 'Non-member');

-- CreateEnum
CREATE TYPE "ServiceUnit" AS ENUM ('kg', 'pcs', 'm²', 'pair');

-- CreateEnum
CREATE TYPE "MaterialUnit" AS ENUM ('kg', 'L', 'roll', 'pcs');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('Stock in', 'Stock out', 'Transfer');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('Pending', 'Approved', 'Received', 'Rejected');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('Cash', 'QRIS', 'Debit / Transfer', 'Customer wallet');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('Paid', 'Unpaid');

-- CreateEnum
CREATE TYPE "ProductionStage" AS ENUM ('Received', 'Sorting', 'Washing', 'Drying', 'Ironing', 'Packing', 'Ready for pickup', 'Completed');

-- CreateEnum
CREATE TYPE "ShiftStatus" AS ENUM ('Open', 'Closed');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('Scheduled', 'Approved');

-- CreateEnum
CREATE TYPE "CashMovementKind" AS ENUM ('opening', 'cash_sale', 'cash_drop', 'adjustment', 'closing');

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "legal_name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "currency" TEXT NOT NULL DEFAULT 'IDR',
    "logo_url" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_subscriptions" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "plan" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ(3),
    "max_branches" INTEGER,
    "max_users" INTEGER,
    "price" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tenant_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "tenant_id" UUID NOT NULL,
    "business_name" TEXT NOT NULL DEFAULT 'Atasi Laundry',
    "owner_name" TEXT NOT NULL,
    "owner_email" TEXT NOT NULL,
    "owner_phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta (WIB)',
    "currency" TEXT NOT NULL DEFAULT 'IDR — Indonesian Rupiah',
    "daily_summary" BOOLEAN NOT NULL DEFAULT true,
    "low_stock_alert" BOOLEAN NOT NULL DEFAULT true,
    "new_transfer_request" BOOLEAN NOT NULL DEFAULT true,
    "payroll_reminder" BOOLEAN NOT NULL DEFAULT true,
    "whatsapp" JSONB NOT NULL,
    "inventory" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "roles" (
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("tenant_id","key")
);

-- CreateTable
CREATE TABLE "permissions" (
    "key" TEXT NOT NULL,
    "group_name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "tenant_id" UUID NOT NULL,
    "role_key" TEXT NOT NULL,
    "permission_key" TEXT NOT NULL,
    "allowed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("tenant_id","role_key","permission_key")
);

-- CreateTable
CREATE TABLE "branches" (
    "tenant_id" UUID NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "open_hours" TEXT NOT NULL,
    "manager" TEXT NOT NULL,
    "branch_pin_hash" TEXT NOT NULL,
    "pin_updated_by_user_id" UUID,
    "pin_updated_at" TIMESTAMPTZ(3),
    "logo_url" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Open',
    "opened_at" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("tenant_id","branch_code")
);

-- CreateTable
CREATE TABLE "users" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "staff_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "role_key" TEXT NOT NULL,
    "branch_code" VARCHAR(8),
    "pin_hash" TEXT,
    "pin_updated_at" TIMESTAMPTZ(3),
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_at" TIMESTAMPTZ(3),
    "last_login_at" TIMESTAMPTZ(3),
    "joined" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "user_id" UUID,
    "branch_code" VARCHAR(8) NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "shift" TEXT NOT NULL,
    "joined" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "devices" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "device_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "device_fingerprint_hash" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "registered_by_user_id" UUID,
    "registered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "devices_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "login_sessions" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "branch_code" VARCHAR(8),
    "device_id" UUID,
    "token_hash" TEXT NOT NULL,
    "ip_address" TEXT,
    "device_info" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_reason" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "login_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "tenant_id" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "phone_normalized" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "address" TEXT,
    "branch_code" VARCHAR(8) NOT NULL,
    "member_id" TEXT NOT NULL,
    "tier" "MembershipTier" NOT NULL DEFAULT 'Member',
    "wallet_balance" INTEGER NOT NULL DEFAULT 0,
    "points" INTEGER NOT NULL DEFAULT 0,
    "visits" INTEGER NOT NULL DEFAULT 0,
    "last_visit" TIMESTAMPTZ(3),
    "joined" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "favorite_service" TEXT NOT NULL DEFAULT '—',
    "tier_since" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_spent" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "service_categories" (
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("tenant_id","name")
);

-- CreateTable
CREATE TABLE "services" (
    "tenant_id" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category_name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "unit" "ServiceUnit" NOT NULL,
    "min_qty" DECIMAL(12,3) NOT NULL,
    "turnaround" TEXT NOT NULL,
    "turnaround_days" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "service_branch_prices" (
    "tenant_id" UUID NOT NULL,
    "service_id" TEXT NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "price" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "service_branch_prices_pkey" PRIMARY KEY ("tenant_id","service_id","branch_code")
);

-- CreateTable
CREATE TABLE "materials" (
    "tenant_id" UUID NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" "MaterialUnit" NOT NULL,
    "min_level" DECIMAL(12,3) NOT NULL,
    "cost_per_unit" INTEGER NOT NULL,
    "usage_per_week" DECIMAL(12,3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "material_stocks" (
    "tenant_id" UUID NOT NULL,
    "material_id" TEXT NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "material_stocks_pkey" PRIMARY KEY ("tenant_id","material_id","branch_code")
);

-- CreateTable
CREATE TABLE "recipe_lines" (
    "tenant_id" UUID NOT NULL,
    "service_id" TEXT NOT NULL,
    "material_id" TEXT NOT NULL,
    "qty_per_kg" DECIMAL(12,4) NOT NULL,
    "unit" "MaterialUnit" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recipe_lines_pkey" PRIMARY KEY ("tenant_id","service_id","material_id")
);

-- CreateTable
CREATE TABLE "orders" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "customer_id" TEXT,
    "shift_id" VARCHAR(24) NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "cashier_name" TEXT NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_tier" "MembershipTier" NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "address" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "payment_method" "PaymentMethod" NOT NULL,
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'Paid',
    "stage" "ProductionStage" NOT NULL DEFAULT 'Received',
    "cash_received" INTEGER,
    "change" INTEGER,
    "cashback" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "ready_at" TIMESTAMPTZ(3) NOT NULL,
    "paid_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "terminal" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "order_id" VARCHAR(24) NOT NULL,
    "service_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL,
    "unit" "ServiceUnit" NOT NULL,
    "unit_price" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "turnaround" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "pos_shifts" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "opened_by_user_id" UUID NOT NULL,
    "device_id" UUID,
    "cashier_name" TEXT NOT NULL,
    "terminal" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Morning shift',
    "status" "ShiftStatus" NOT NULL DEFAULT 'Closed',
    "opening_float" INTEGER NOT NULL,
    "counted_cash" INTEGER,
    "cash_drop" INTEGER NOT NULL DEFAULT 0,
    "opened_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "closed_at" TIMESTAMPTZ(3),
    "cash_drop_time" TIMESTAMPTZ(3),
    "drop_ref" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pos_shifts_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "cash_movements" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "shift_id" VARCHAR(24) NOT NULL,
    "kind" "CashMovementKind" NOT NULL,
    "label" TEXT NOT NULL,
    "sublabel" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "to_branch_code" VARCHAR(8),
    "material_id" TEXT NOT NULL,
    "transfer_id" VARCHAR(24),
    "type" "StockMovementType" NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL,
    "unit_cost" INTEGER,
    "reference" TEXT NOT NULL,
    "reason" TEXT,
    "supplier" TEXT,
    "invoice" TEXT,
    "note" TEXT,
    "recorded_by_user_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "transfers" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "from_code" VARCHAR(8) NOT NULL,
    "to_code" VARCHAR(8) NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'Pending',
    "requested_by_user_id" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(3) NOT NULL,
    "approved_by_user_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "received_by_user_id" UUID,
    "received_at" TIMESTAMPTZ(3),
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transfers_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "transfer_items" (
    "tenant_id" UUID NOT NULL,
    "transfer_id" VARCHAR(24) NOT NULL,
    "material_id" TEXT NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transfer_items_pkey" PRIMARY KEY ("tenant_id","transfer_id","material_id")
);

-- CreateTable
CREATE TABLE "branch_stock_records" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "material_id" TEXT,
    "material_name" TEXT NOT NULL,
    "qty" DECIMAL(12,3) NOT NULL,
    "unit" VARCHAR(16) NOT NULL,
    "price" INTEGER NOT NULL,
    "record_date" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "branch_stock_records_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "salary_records" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8) NOT NULL,
    "employee_id" VARCHAR(24),
    "employee_name" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "pay_date" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "salary_records_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "tenant_id" UUID NOT NULL,
    "id" VARCHAR(24) NOT NULL,
    "branch_code" VARCHAR(8),
    "label" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "expense_date" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "attendances" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "employee_id" VARCHAR(24) NOT NULL,
    "work_date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "clock_in" TIMESTAMPTZ(3),
    "clock_out" TIMESTAMPTZ(3),
    "note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "attendances_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "payroll_runs" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'Scheduled',
    "scheduled_for" DATE NOT NULL,
    "base_total" INTEGER NOT NULL DEFAULT 0,
    "allowances_total" INTEGER NOT NULL DEFAULT 0,
    "overtime_total" INTEGER NOT NULL DEFAULT 0,
    "overtime_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "employee_count" INTEGER NOT NULL DEFAULT 0,
    "processed_by_user_id" UUID,
    "processed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payroll_runs_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "payroll_items" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "payroll_run_id" UUID NOT NULL,
    "employee_id" VARCHAR(24) NOT NULL,
    "base_amount" INTEGER NOT NULL,
    "allowances_amount" INTEGER NOT NULL,
    "overtime_hours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "overtime_amount" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payroll_items_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "wallet_transactions" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_id" VARCHAR(24),
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "point_ledger" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_id" VARCHAR(24),
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "point_ledger_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "tenant_id" UUID NOT NULL,
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "actor_type" TEXT NOT NULL DEFAULT 'user',
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before_data" JSONB,
    "after_data" JSONB,
    "ip_address" TEXT,
    "request_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("tenant_id","id")
);

-- CreateTable
CREATE TABLE "counters" (
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "counters_pkey" PRIMARY KEY ("tenant_id","name")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE INDEX "tenant_subscriptions_tenant_id_idx" ON "tenant_subscriptions"("tenant_id");

-- CreateIndex
CREATE INDEX "role_permissions_tenant_id_permission_key_idx" ON "role_permissions"("tenant_id", "permission_key");

-- CreateIndex
CREATE INDEX "users_tenant_id_branch_code_idx" ON "users"("tenant_id", "branch_code");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_id_key" ON "users"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_staff_id_key" ON "users"("tenant_id", "staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "employees_tenant_id_branch_code_idx" ON "employees"("tenant_id", "branch_code");

-- CreateIndex
CREATE UNIQUE INDEX "employees_tenant_id_user_id_key" ON "employees"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "employees_tenant_id_email_key" ON "employees"("tenant_id", "email");

-- CreateIndex
CREATE INDEX "devices_tenant_id_branch_code_idx" ON "devices"("tenant_id", "branch_code");

-- CreateIndex
CREATE UNIQUE INDEX "devices_tenant_id_device_code_key" ON "devices"("tenant_id", "device_code");

-- CreateIndex
CREATE UNIQUE INDEX "login_sessions_token_hash_key" ON "login_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "login_sessions_expires_at_idx" ON "login_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "login_sessions_tenant_id_user_id_idx" ON "login_sessions"("tenant_id", "user_id");

-- CreateIndex
CREATE INDEX "customers_tenant_id_branch_code_idx" ON "customers"("tenant_id", "branch_code");

-- CreateIndex
CREATE UNIQUE INDEX "customers_tenant_id_phone_normalized_key" ON "customers"("tenant_id", "phone_normalized");

-- CreateIndex
CREATE UNIQUE INDEX "customers_tenant_id_member_id_key" ON "customers"("tenant_id", "member_id");

-- CreateIndex
CREATE INDEX "services_tenant_id_category_name_idx" ON "services"("tenant_id", "category_name");

-- CreateIndex
CREATE UNIQUE INDEX "services_tenant_id_code_key" ON "services"("tenant_id", "code");

-- CreateIndex
CREATE INDEX "orders_tenant_id_branch_code_created_at_idx" ON "orders"("tenant_id", "branch_code", "created_at");

-- CreateIndex
CREATE INDEX "orders_tenant_id_created_at_idx" ON "orders"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "orders_tenant_id_paid_at_idx" ON "orders"("tenant_id", "paid_at");

-- CreateIndex
CREATE INDEX "orders_tenant_id_stage_idx" ON "orders"("tenant_id", "stage");

-- CreateIndex
CREATE INDEX "orders_tenant_id_shift_id_idx" ON "orders"("tenant_id", "shift_id");

-- CreateIndex
CREATE INDEX "order_items_tenant_id_order_id_idx" ON "order_items"("tenant_id", "order_id");

-- CreateIndex
CREATE INDEX "pos_shifts_tenant_id_branch_code_opened_at_idx" ON "pos_shifts"("tenant_id", "branch_code", "opened_at");

-- CreateIndex
CREATE INDEX "cash_movements_tenant_id_shift_id_idx" ON "cash_movements"("tenant_id", "shift_id");

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_branch_code_occurred_at_idx" ON "stock_movements"("tenant_id", "branch_code", "occurred_at");

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_material_id_idx" ON "stock_movements"("tenant_id", "material_id");

-- CreateIndex
CREATE INDEX "stock_movements_tenant_id_transfer_id_idx" ON "stock_movements"("tenant_id", "transfer_id");

-- CreateIndex
CREATE INDEX "transfers_tenant_id_status_idx" ON "transfers"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "branch_stock_records_tenant_id_branch_code_record_date_idx" ON "branch_stock_records"("tenant_id", "branch_code", "record_date");

-- CreateIndex
CREATE INDEX "salary_records_tenant_id_branch_code_pay_date_idx" ON "salary_records"("tenant_id", "branch_code", "pay_date");

-- CreateIndex
CREATE INDEX "expenses_tenant_id_expense_date_idx" ON "expenses"("tenant_id", "expense_date");

-- CreateIndex
CREATE INDEX "expenses_tenant_id_branch_code_idx" ON "expenses"("tenant_id", "branch_code");

-- CreateIndex
CREATE INDEX "attendances_tenant_id_work_date_idx" ON "attendances"("tenant_id", "work_date");

-- CreateIndex
CREATE UNIQUE INDEX "attendances_tenant_id_employee_id_work_date_key" ON "attendances"("tenant_id", "employee_id", "work_date");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_items_tenant_id_payroll_run_id_employee_id_key" ON "payroll_items"("tenant_id", "payroll_run_id", "employee_id");

-- CreateIndex
CREATE INDEX "wallet_transactions_tenant_id_customer_id_created_at_idx" ON "wallet_transactions"("tenant_id", "customer_id", "created_at");

-- CreateIndex
CREATE INDEX "point_ledger_tenant_id_customer_id_created_at_idx" ON "point_ledger"("tenant_id", "customer_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_entity_type_entity_id_idx" ON "audit_logs"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at");


-- ============================================================
-- Atasi Laundry ? ERD v0.3 integrity additions (FK komposit, CHECK, index, RLS)
-- ============================================================

-- Foreign key komposit (tenant_id, ...)
ALTER TABLE "tenant_subscriptions" ADD CONSTRAINT "fk_tenant_subscriptions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "settings" ADD CONSTRAINT "fk_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "roles" ADD CONSTRAINT "fk_roles_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "fk_role_permissions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "fk_role_permissions_tenant_id_role_key" FOREIGN KEY ("tenant_id", "role_key") REFERENCES "roles" ("tenant_id", "key") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "role_permissions" ADD CONSTRAINT "fk_role_permissions_permission_key" FOREIGN KEY ("permission_key") REFERENCES "permissions" ("key") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "branches" ADD CONSTRAINT "fk_branches_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "fk_users_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "fk_users_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "users" ADD CONSTRAINT "fk_users_tenant_id_role_key" FOREIGN KEY ("tenant_id", "role_key") REFERENCES "roles" ("tenant_id", "key") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "branches" ADD CONSTRAINT "fk_branches_tenant_id_pin_updated_by_user_id" FOREIGN KEY ("tenant_id", "pin_updated_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("pin_updated_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "employees" ADD CONSTRAINT "fk_employees_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employees" ADD CONSTRAINT "fk_employees_tenant_id_user_id" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("user_id") ON UPDATE CASCADE;
ALTER TABLE "employees" ADD CONSTRAINT "fk_employees_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "devices" ADD CONSTRAINT "fk_devices_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "devices" ADD CONSTRAINT "fk_devices_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "devices" ADD CONSTRAINT "fk_devices_tenant_id_registered_by_user_id" FOREIGN KEY ("tenant_id", "registered_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("registered_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "login_sessions" ADD CONSTRAINT "fk_login_sessions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "login_sessions" ADD CONSTRAINT "fk_login_sessions_tenant_id_user_id" FOREIGN KEY ("tenant_id", "user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "login_sessions" ADD CONSTRAINT "fk_login_sessions_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE SET NULL ("branch_code") ON UPDATE CASCADE;
ALTER TABLE "login_sessions" ADD CONSTRAINT "fk_login_sessions_tenant_id_device_id" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices" ("tenant_id", "id") ON DELETE SET NULL ("device_id") ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "fk_customers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "fk_customers_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_categories" ADD CONSTRAINT "fk_service_categories_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "services" ADD CONSTRAINT "fk_services_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "services" ADD CONSTRAINT "fk_services_tenant_id_category_name" FOREIGN KEY ("tenant_id", "category_name") REFERENCES "service_categories" ("tenant_id", "name") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_branch_prices" ADD CONSTRAINT "fk_service_branch_prices_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_branch_prices" ADD CONSTRAINT "fk_service_branch_prices_tenant_id_service_id" FOREIGN KEY ("tenant_id", "service_id") REFERENCES "services" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_branch_prices" ADD CONSTRAINT "fk_service_branch_prices_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "materials" ADD CONSTRAINT "fk_materials_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "material_stocks" ADD CONSTRAINT "fk_material_stocks_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "material_stocks" ADD CONSTRAINT "fk_material_stocks_tenant_id_material_id" FOREIGN KEY ("tenant_id", "material_id") REFERENCES "materials" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "material_stocks" ADD CONSTRAINT "fk_material_stocks_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recipe_lines" ADD CONSTRAINT "fk_recipe_lines_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recipe_lines" ADD CONSTRAINT "fk_recipe_lines_tenant_id_service_id" FOREIGN KEY ("tenant_id", "service_id") REFERENCES "services" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recipe_lines" ADD CONSTRAINT "fk_recipe_lines_tenant_id_material_id" FOREIGN KEY ("tenant_id", "material_id") REFERENCES "materials" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_tenant_id_customer_id" FOREIGN KEY ("tenant_id", "customer_id") REFERENCES "customers" ("tenant_id", "id") ON DELETE SET NULL ("customer_id") ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_tenant_id_shift_id" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "pos_shifts" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "fk_orders_tenant_id_created_by_user_id" FOREIGN KEY ("tenant_id", "created_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_items" ADD CONSTRAINT "fk_order_items_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_items" ADD CONSTRAINT "fk_order_items_tenant_id_order_id" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_items" ADD CONSTRAINT "fk_order_items_tenant_id_service_id" FOREIGN KEY ("tenant_id", "service_id") REFERENCES "services" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pos_shifts" ADD CONSTRAINT "fk_pos_shifts_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pos_shifts" ADD CONSTRAINT "fk_pos_shifts_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pos_shifts" ADD CONSTRAINT "fk_pos_shifts_tenant_id_opened_by_user_id" FOREIGN KEY ("tenant_id", "opened_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "pos_shifts" ADD CONSTRAINT "fk_pos_shifts_tenant_id_device_id" FOREIGN KEY ("tenant_id", "device_id") REFERENCES "devices" ("tenant_id", "id") ON DELETE SET NULL ("device_id") ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "fk_cash_movements_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "fk_cash_movements_tenant_id_shift_id" FOREIGN KEY ("tenant_id", "shift_id") REFERENCES "pos_shifts" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cash_movements" ADD CONSTRAINT "fk_cash_movements_tenant_id_created_by_user_id" FOREIGN KEY ("tenant_id", "created_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id_to_branch_code" FOREIGN KEY ("tenant_id", "to_branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE SET NULL ("to_branch_code") ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id_material_id" FOREIGN KEY ("tenant_id", "material_id") REFERENCES "materials" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id_transfer_id" FOREIGN KEY ("tenant_id", "transfer_id") REFERENCES "transfers" ("tenant_id", "id") ON DELETE SET NULL ("transfer_id") ON UPDATE CASCADE;
ALTER TABLE "stock_movements" ADD CONSTRAINT "fk_stock_movements_tenant_id_recorded_by_user_id" FOREIGN KEY ("tenant_id", "recorded_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id_from_code" FOREIGN KEY ("tenant_id", "from_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id_to_code" FOREIGN KEY ("tenant_id", "to_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id_requested_by_user_id" FOREIGN KEY ("tenant_id", "requested_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id_approved_by_user_id" FOREIGN KEY ("tenant_id", "approved_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("approved_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "transfers" ADD CONSTRAINT "fk_transfers_tenant_id_received_by_user_id" FOREIGN KEY ("tenant_id", "received_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("received_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "transfer_items" ADD CONSTRAINT "fk_transfer_items_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transfer_items" ADD CONSTRAINT "fk_transfer_items_tenant_id_transfer_id" FOREIGN KEY ("tenant_id", "transfer_id") REFERENCES "transfers" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transfer_items" ADD CONSTRAINT "fk_transfer_items_tenant_id_material_id" FOREIGN KEY ("tenant_id", "material_id") REFERENCES "materials" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "branch_stock_records" ADD CONSTRAINT "fk_branch_stock_records_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "branch_stock_records" ADD CONSTRAINT "fk_branch_stock_records_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "branch_stock_records" ADD CONSTRAINT "fk_branch_stock_records_tenant_id_material_id" FOREIGN KEY ("tenant_id", "material_id") REFERENCES "materials" ("tenant_id", "id") ON DELETE SET NULL ("material_id") ON UPDATE CASCADE;
ALTER TABLE "branch_stock_records" ADD CONSTRAINT "fk_branch_stock_records_tenant_id_recorded_by_user_id" FOREIGN KEY ("tenant_id", "recorded_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "salary_records" ADD CONSTRAINT "fk_salary_records_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "salary_records" ADD CONSTRAINT "fk_salary_records_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "salary_records" ADD CONSTRAINT "fk_salary_records_tenant_id_employee_id" FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "employees" ("tenant_id", "id") ON DELETE SET NULL ("employee_id") ON UPDATE CASCADE;
ALTER TABLE "salary_records" ADD CONSTRAINT "fk_salary_records_tenant_id_recorded_by_user_id" FOREIGN KEY ("tenant_id", "recorded_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "fk_expenses_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "fk_expenses_tenant_id_branch_code" FOREIGN KEY ("tenant_id", "branch_code") REFERENCES "branches" ("tenant_id", "branch_code") ON DELETE SET NULL ("branch_code") ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "fk_expenses_tenant_id_recorded_by_user_id" FOREIGN KEY ("tenant_id", "recorded_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attendances" ADD CONSTRAINT "fk_attendances_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attendances" ADD CONSTRAINT "fk_attendances_tenant_id_employee_id" FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "employees" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_runs" ADD CONSTRAINT "fk_payroll_runs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_runs" ADD CONSTRAINT "fk_payroll_runs_tenant_id_processed_by_user_id" FOREIGN KEY ("tenant_id", "processed_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("processed_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "payroll_items" ADD CONSTRAINT "fk_payroll_items_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_items" ADD CONSTRAINT "fk_payroll_items_tenant_id_payroll_run_id" FOREIGN KEY ("tenant_id", "payroll_run_id") REFERENCES "payroll_runs" ("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payroll_items" ADD CONSTRAINT "fk_payroll_items_tenant_id_employee_id" FOREIGN KEY ("tenant_id", "employee_id") REFERENCES "employees" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "fk_wallet_transactions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "fk_wallet_transactions_tenant_id_customer_id" FOREIGN KEY ("tenant_id", "customer_id") REFERENCES "customers" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "fk_wallet_transactions_tenant_id_order_id" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders" ("tenant_id", "id") ON DELETE SET NULL ("order_id") ON UPDATE CASCADE;
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "fk_wallet_transactions_tenant_id_created_by_user_id" FOREIGN KEY ("tenant_id", "created_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("created_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "point_ledger" ADD CONSTRAINT "fk_point_ledger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "point_ledger" ADD CONSTRAINT "fk_point_ledger_tenant_id_customer_id" FOREIGN KEY ("tenant_id", "customer_id") REFERENCES "customers" ("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "point_ledger" ADD CONSTRAINT "fk_point_ledger_tenant_id_order_id" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders" ("tenant_id", "id") ON DELETE SET NULL ("order_id") ON UPDATE CASCADE;
ALTER TABLE "point_ledger" ADD CONSTRAINT "fk_point_ledger_tenant_id_created_by_user_id" FOREIGN KEY ("tenant_id", "created_by_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("created_by_user_id") ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "fk_audit_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "fk_audit_logs_tenant_id_actor_user_id" FOREIGN KEY ("tenant_id", "actor_user_id") REFERENCES "users" ("tenant_id", "id") ON DELETE SET NULL ("actor_user_id") ON UPDATE CASCADE;
ALTER TABLE "counters" ADD CONSTRAINT "fk_counters_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants" ("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Partial unique index: satu shift Open per cabang per tenant
CREATE UNIQUE INDEX "uq_pos_shifts_open_per_branch" ON "pos_shifts" ("tenant_id", "branch_code") WHERE "status" = 'Open';

-- Kategori unik case-insensitive per tenant
CREATE UNIQUE INDEX "uq_service_categories_tenant_lower_name" ON "service_categories" ("tenant_id", lower("name"));

-- CHECK constraints (rupiah bulat & kuantitas)
ALTER TABLE "services" ADD CONSTRAINT "chk_services_price_positive" CHECK ("price" > 0 AND "min_qty" > 0);
ALTER TABLE "service_branch_prices" ADD CONSTRAINT "chk_service_branch_prices_price_positive" CHECK ("price" > 0);
ALTER TABLE "materials" ADD CONSTRAINT "chk_materials_amounts_nonnegative" CHECK ("min_level" >= 0 AND "cost_per_unit" >= 0 AND "usage_per_week" >= 0);
ALTER TABLE "material_stocks" ADD CONSTRAINT "chk_material_stocks_qty_nonnegative" CHECK ("qty" >= 0);
ALTER TABLE "customers" ADD CONSTRAINT "chk_customers_balances_nonnegative" CHECK ("wallet_balance" >= 0 AND "points" >= 0 AND "visits" >= 0 AND "total_spent" >= 0);
ALTER TABLE "orders" ADD CONSTRAINT "chk_orders_amounts_nonnegative" CHECK ("subtotal" >= 0 AND "discount" >= 0 AND "total" >= 0 AND "cashback" >= 0);
ALTER TABLE "order_items" ADD CONSTRAINT "chk_order_items_amounts_nonnegative" CHECK ("qty" > 0 AND "unit_price" > 0 AND "total" >= 0);
ALTER TABLE "pos_shifts" ADD CONSTRAINT "chk_pos_shifts_amounts_nonnegative" CHECK ("opening_float" >= 0 AND "cash_drop" >= 0 AND ("counted_cash" IS NULL OR "counted_cash" >= 0));
ALTER TABLE "branch_stock_records" ADD CONSTRAINT "chk_branch_stock_records_amounts" CHECK ("qty" > 0 AND "price" > 0);
ALTER TABLE "salary_records" ADD CONSTRAINT "chk_salary_records_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "expenses" ADD CONSTRAINT "chk_expenses_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "transfer_items" ADD CONSTRAINT "chk_transfer_items_qty_positive" CHECK ("qty" > 0);
ALTER TABLE "stock_movements" ADD CONSTRAINT "chk_stock_movements_qty_positive" CHECK ("qty" > 0);
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "chk_wallet_transactions_balance_nonnegative" CHECK ("balance_after" >= 0);
ALTER TABLE "point_ledger" ADD CONSTRAINT "chk_point_ledger_balance_nonnegative" CHECK ("balance_after" >= 0);

-- Row Level Security: aktifkan RLS + policy tenant isolation pada seluruh tabel bisnis.
-- Catatan: role aplikasi produksi TIDAK boleh memiliki BYPASSRLS dan bukan pemilik tabel.
ALTER TABLE "tenant_subscriptions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_tenant_subscriptions" ON "tenant_subscriptions" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "settings" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_settings" ON "settings" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_roles" ON "roles" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "role_permissions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_role_permissions" ON "role_permissions" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "branches" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_branches" ON "branches" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_users" ON "users" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "employees" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_employees" ON "employees" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "devices" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_devices" ON "devices" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "login_sessions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_login_sessions" ON "login_sessions" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_customers" ON "customers" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "service_categories" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_service_categories" ON "service_categories" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "services" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_services" ON "services" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "service_branch_prices" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_service_branch_prices" ON "service_branch_prices" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "materials" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_materials" ON "materials" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "material_stocks" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_material_stocks" ON "material_stocks" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "recipe_lines" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_recipe_lines" ON "recipe_lines" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_orders" ON "orders" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_order_items" ON "order_items" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "pos_shifts" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_pos_shifts" ON "pos_shifts" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "cash_movements" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_cash_movements" ON "cash_movements" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "stock_movements" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_stock_movements" ON "stock_movements" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "transfers" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_transfers" ON "transfers" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "transfer_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_transfer_items" ON "transfer_items" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "branch_stock_records" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_branch_stock_records" ON "branch_stock_records" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "salary_records" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_salary_records" ON "salary_records" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_expenses" ON "expenses" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "attendances" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_attendances" ON "attendances" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "payroll_runs" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_payroll_runs" ON "payroll_runs" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "payroll_items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_payroll_items" ON "payroll_items" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "wallet_transactions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_wallet_transactions" ON "wallet_transactions" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "point_ledger" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_point_ledger" ON "point_ledger" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_audit_logs" ON "audit_logs" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "counters" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_counters" ON "counters" USING ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("tenant_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_self" ON "tenants" USING ("id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid) WITH CHECK ("id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
ALTER TABLE "permissions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "permissions_read" ON "permissions" FOR SELECT USING (true);
