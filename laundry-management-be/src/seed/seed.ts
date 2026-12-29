import {
  AttendanceStatus,
  CashMovementKind,
  MaterialUnit,
  MembershipTier,
  PayrollStatus,
  PaymentMethod,
  PaymentStatus,
  ProductionStage,
  ServiceUnit,
  ShiftStatus,
  StockMovementType,
  TransferStatus,
  type Prisma,
  type PrismaClient,
} from '../generated/prisma/client.js';
import { hashPin } from '../lib/password.js';
import { PERMISSION_DEFINITIONS, ROLE_DEFINITIONS } from '../lib/permissions.js';

export const TENANT_ID = '00000000-0000-4000-8000-000000000999';
export const OWNER_USER_ID = '00000000-0000-4000-8000-000000000001';
export const REFERENCE_DAY = '2026-12-16';
export const DEMO_BRANCH_PINS: Record<string, string> = {
  KMG: '2401',
  DGO: '3182',
  MTG: '4726',
  SPD: '5308',
  PDI: '6145',
  BSD: '7260',
  BTR: '8354',
  KGD: '9417',
};

const uuid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (day: string, time: string): Date => new Date(`${day}T${time}:00+07:00`);
const day = (value: string): Date => new Date(`${value}T00:00:00.000Z`);

const BRANCHES = [
  { code: 'KMG', name: 'Atasi Kemang', city: 'Jakarta Selatan', address: 'Jl. Kemang Raya No. 12, Jakarta Selatan 12730', phone: '+62 21 5088 1234', manager: 'Rina Kartika', staff: 12, openedAt: '2021-03-08', cashierName: 'Siti Aminah', cashierId: 'KMG-009', cashierRole: 'Senior Cashier', cashierEmail: 'siti.aminah@atasilaundry.id', cashierPhone: '+62 812-8890-2211' },
  { code: 'DGO', name: 'Atasi Dago', city: 'Bandung', address: 'Jl. Ir. H. Juanda No. 88, Bandung 40135', phone: '+62 22 2504 8812', manager: 'Melati Kusuma', staff: 10, openedAt: '2021-11-20', cashierName: 'Ayu Lestari', cashierId: 'DGO-002', cashierRole: 'Cashier', cashierEmail: 'ayu.lestari@atasilaundry.id', cashierPhone: '+62 22 2504 8813' },
  { code: 'MTG', name: 'Atasi Menteng', city: 'Jakarta Pusat', address: 'Jl. HOS Cokroaminoto No. 41, Jakarta Pusat 10350', phone: '+62 21 3190 4421', manager: 'Yusuf Maulana', staff: 9, openedAt: '2022-02-14', cashierName: 'Bima Pratama', cashierId: 'MTG-002', cashierRole: 'Cashier', cashierEmail: 'bima.pratama@atasilaundry.id', cashierPhone: '+62 21 3190 4422' },
  { code: 'SPD', name: 'Atasi Senopati', city: 'Jakarta Selatan', address: 'Jl. Senopati No. 57, Jakarta Selatan 12190', phone: '+62 21 5792 3310', manager: 'Bagas Nugroho', staff: 9, openedAt: '2022-06-01', cashierName: 'Sari Wulandari', cashierId: 'SPD-002', cashierRole: 'Cashier', cashierEmail: 'sari.wulandari@atasilaundry.id', cashierPhone: '+62 21 5792 3311' },
  { code: 'PDI', name: 'Atasi Pondok Indah', city: 'Jakarta Selatan', address: 'Jl. Metro Pondok Indah No. 9, Jakarta Selatan 12310', phone: '+62 21 7590 2214', manager: 'Citra Maharani', staff: 8, openedAt: '2022-09-12', cashierName: 'Rani Permata', cashierId: 'PDI-002', cashierRole: 'Cashier', cashierEmail: 'rani.permata@atasilaundry.id', cashierPhone: '+62 21 7590 2215' },
  { code: 'BSD', name: 'Atasi BSD', city: 'Tangerang', address: 'Jl. Pahlawan Seribu No. 21, Tangerang Selatan 15322', phone: '+62 21 5312 7740', manager: 'Lestari Wulandari', staff: 9, openedAt: '2023-01-09', cashierName: 'Fajar Ramadhan', cashierId: 'BSD-002', cashierRole: 'Cashier', cashierEmail: 'fajar.ramadhan@atasilaundry.id', cashierPhone: '+62 21 5312 7741' },
  { code: 'BTR', name: 'Atasi Bintaro', city: 'Tangerang Selatan', address: 'Jl. Bintaro Utama 3A No. 18, Tangerang Selatan 15225', phone: '+62 21 7486 1190', manager: 'Hendra Wijaya', staff: 8, openedAt: '2023-05-22', cashierName: 'Nadia Safitri', cashierId: 'BTR-002', cashierRole: 'Cashier', cashierEmail: 'nadia.safitri@atasilaundry.id', cashierPhone: '+62 21 7486 1191' },
  { code: 'KGD', name: 'Atasi Kelapa Gading', city: 'Jakarta Utara', address: 'Jl. Boulevard Raya Blok LA2 No. 6, Jakarta Utara 14240', phone: '+62 21 4520 8871', manager: 'Maya Sari', staff: 7, openedAt: '2023-10-03', cashierName: 'Rizky Pratama', cashierId: 'KGD-002', cashierRole: 'Cashier', cashierEmail: 'rizky.pratama@atasilaundry.id', cashierPhone: '+62 21 4520 8872' },
] as const;

const CATEGORIES = ['Wash & Fold', 'Ironing', 'Dry Clean', 'Express', 'Home Textile', 'Add-ons'];

const MATERIALS = [
  { id: 'mat-detergen', name: 'Detergen Powder', unit: MaterialUnit.kg, minLevel: 40, costPerUnit: 30000, usagePerWeek: 28, stock: { KMG: 86, DGO: 34, MTG: 52, SPD: 48, PDI: 29, BSD: 55, BTR: 46, KGD: 44 } },
  { id: 'mat-pewangi', name: 'Pewangi & Softener', unit: MaterialUnit.L, minLevel: 20, costPerUnit: 42000, usagePerWeek: 11, stock: { KMG: 44, DGO: 26, MTG: 18, SPD: 24, PDI: 25, BSD: 28, BTR: 15, KGD: 21 } },
  { id: 'mat-bleach', name: 'Pemutih (Bleach)', unit: MaterialUnit.L, minLevel: 12, costPerUnit: 15000, usagePerWeek: 4, stock: { KMG: 22, DGO: 14, MTG: 16, SPD: 9, PDI: 14, BSD: 15, BTR: 13, KGD: 12 } },
  { id: 'mat-soda', name: 'Soda Ash', unit: MaterialUnit.kg, minLevel: 10, costPerUnit: 20000, usagePerWeek: 3, stock: { KMG: 18, DGO: 12, MTG: 11, SPD: 13, PDI: 8, BSD: 14, BTR: 9, KGD: 10 } },
  { id: 'mat-plastik', name: 'Plastik Packing', unit: MaterialUnit.roll, minLevel: 8, costPerUnit: 45000, usagePerWeek: 6, stock: { KMG: 24, DGO: 14, MTG: 10, SPD: 12, PDI: 16, BSD: 13, BTR: 11, KGD: 7 } },
  { id: 'mat-hanger', name: 'Hanger', unit: MaterialUnit.pcs, minLevel: 100, costPerUnit: 1200, usagePerWeek: 40, stock: { KMG: 420, DGO: 160, MTG: 150, SPD: 180, PDI: 190, BSD: 170, BTR: 140, KGD: 120 } },
  { id: 'mat-solvent', name: 'Dry Clean Solvent', unit: MaterialUnit.L, minLevel: 15, costPerUnit: 75000, usagePerWeek: 6, stock: { KMG: 30, DGO: 20, MTG: 22, SPD: 18, PDI: 20, BSD: 24, BTR: 12, KGD: 16 } },
] as const;

interface SeedService {
  id: string; name: string; category: string; price: number; unit: ServiceUnit; minQty: number; turnaround: string; turnaroundDays: number; active: boolean; description: string;
  recipe: { materialId: string; qtyPerKg: number; unit: MaterialUnit }[];
  overrides?: Record<string, number>;
}

const SERVICES: SeedService[] = [
  { id: 'svc-001', name: 'Cuci Kering Lipat', category: 'Wash & Fold', price: 7500, unit: ServiceUnit.kg, minQty: 2, turnaround: '2–3 days', turnaroundDays: 2, active: true, description: 'Everyday laundry, washed, dried, and neatly folded.', recipe: [{ materialId: 'mat-detergen', qtyPerKg: 0.02, unit: MaterialUnit.kg }, { materialId: 'mat-pewangi', qtyPerKg: 0.01, unit: MaterialUnit.L }, { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: MaterialUnit.roll }] },
  { id: 'svc-002', name: 'Cuci Kering Setrika', category: 'Wash & Fold', price: 8500, unit: ServiceUnit.kg, minQty: 2, turnaround: '3 days', turnaroundDays: 3, active: true, description: 'Washed, dried, and pressed for a crisp, ready-to-wear finish.', recipe: [{ materialId: 'mat-detergen', qtyPerKg: 0.02, unit: MaterialUnit.kg }, { materialId: 'mat-pewangi', qtyPerKg: 0.01, unit: MaterialUnit.L }, { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: MaterialUnit.roll }] },
  { id: 'svc-003', name: 'Setrika Saja', category: 'Ironing', price: 5000, unit: ServiceUnit.kg, minQty: 2, turnaround: '1–2 days', turnaroundDays: 1, active: true, description: 'Professional pressing for already-clean clothes and uniforms.', recipe: [] },
  { id: 'svc-004', name: 'Dry Clean', category: 'Dry Clean', price: 25000, unit: ServiceUnit.pcs, minQty: 1, turnaround: '3–4 days', turnaroundDays: 3, active: true, description: 'Gentle solvent care for suits, dresses, and delicate fabrics.', recipe: [{ materialId: 'mat-solvent', qtyPerKg: 0.15, unit: MaterialUnit.L }, { materialId: 'mat-plastik', qtyPerKg: 0.05, unit: MaterialUnit.roll }] },
  { id: 'svc-005', name: 'Express Wash', category: 'Express', price: 15000, unit: ServiceUnit.kg, minQty: 2.5, turnaround: '6–8 hours', turnaroundDays: 0, active: true, description: 'Same-day wash and fold, ready for pickup in 6–8 hours.', recipe: [{ materialId: 'mat-detergen', qtyPerKg: 0.025, unit: MaterialUnit.kg }, { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: MaterialUnit.roll }], overrides: { MTG: 16000, SPD: 16000, PDI: 17000, BTR: 14000, KGD: 16000 } },
  { id: 'svc-006', name: 'Bed Cover', category: 'Home Textile', price: 30000, unit: ServiceUnit.pcs, minQty: 1, turnaround: '2–3 days', turnaroundDays: 2, active: true, description: 'Deep clean for bed covers, blankets, duvets, and pillows.', recipe: [] },
  { id: 'svc-007', name: 'Karpet & Permadani', category: 'Home Textile', price: 22000, unit: ServiceUnit.m2, minQty: 2, turnaround: '4–5 days', turnaroundDays: 4, active: true, description: 'Deep extraction for rugs, carpets, and prayer mats.', recipe: [] },
  { id: 'svc-008', name: 'Gorden', category: 'Home Textile', price: 18000, unit: ServiceUnit.kg, minQty: 3, turnaround: '3–4 days', turnaroundDays: 3, active: true, description: 'Curtain deep clean with gentle drying and a steam finish.', recipe: [] },
  { id: 'svc-009', name: 'Sepatu & Tas', category: 'Add-ons', price: 35000, unit: ServiceUnit.pair, minQty: 1, turnaround: '3 days', turnaroundDays: 3, active: false, description: 'Hand cleaning for sneakers, leather shoes, and bags.', recipe: [] },
];

const CUSTOMERS = [
  { id: 'c-dinda', name: 'Dinda Lestari', phone: '0812-3344-5566', email: 'dinda.lestari@mail.com', branchCode: 'KMG', memberId: 'KMG-C-0412', tier: MembershipTier.Gold_member, wallet: 310_000, points: 1240, visits: 14, favorite: 'Cuci Kering Lipat', total: 814_800 },
  { id: 'c-sarah', name: 'Sarah Wijaya', phone: '0813-2210-8877', email: 'sarah.wijaya@mail.com', branchCode: 'KMG', memberId: 'KMG-C-0388', tier: MembershipTier.Member, wallet: 180_000, points: 890, visits: 11, favorite: 'Cuci Kering Lipat', total: 492_000 },
  { id: 'c-rizky', name: 'Rizky Hidayat', phone: '0813-7788-9911', email: 'rizky.hidayat@mail.com', branchCode: 'KMG', memberId: 'KMG-C-0561', tier: MembershipTier.Non_member, wallet: 0, points: 0, visits: 3, favorite: 'Cuci Kering Lipat', total: 154_000 },
  { id: 'c-maya', name: 'Maya Putri', phone: '0819-5566-7788', email: 'maya.putri@mail.com', branchCode: 'MTG', memberId: 'MTG-C-0176', tier: MembershipTier.Gold_member, wallet: 420_000, points: 2105, visits: 21, favorite: 'Dry Clean', total: 1_640_000 },
  { id: 'c-budi', name: 'Budi Santoso', phone: '0857-1122-3344', email: 'budi.santoso@mail.com', branchCode: 'DGO', memberId: 'DGO-C-0210', tier: MembershipTier.Silver_member, wallet: 85_000, points: 620, visits: 9, favorite: 'Express Wash', total: 410_000 },
  { id: 'c-andi', name: 'Andi Pratama', phone: '0812-9087-6543', email: 'andi.pratama@mail.com', branchCode: 'BSD', memberId: 'BSD-C-0129', tier: MembershipTier.Basic_member, wallet: 45_000, points: 230, visits: 5, favorite: 'Cuci Kering Setrika', total: 188_000 },
  { id: 'c-siti', name: 'Siti Rahmawati', phone: '0858-4433-2211', email: 'siti.rahmawati@mail.com', branchCode: 'DGO', memberId: 'DGO-C-0298', tier: MembershipTier.Silver_member, wallet: 150_000, points: 540, visits: 8, favorite: 'Bed Cover', total: 360_000 },
  { id: 'c-tania', name: 'Tania Putri', phone: '0813-7100-1301', email: 'tania.putri@mail.com', branchCode: 'PDI', memberId: 'PDI-C-0088', tier: MembershipTier.Gold_member, wallet: 260_000, points: 1100, visits: 12, favorite: 'Dry Clean', total: 980_000 },
];

const digits = (phone: string): string => phone.replace(/\D/g, '');

interface SeedOrderInput {
  id: string; branchCode: string; customerId: string | null; customerName?: string; createdAt: Date; paidAt?: Date | null; completedAt?: Date | null;
  items: { serviceId: string; qty: number }[]; method: PaymentMethod; stage: ProductionStage; paymentStatus?: PaymentStatus; cashReceived?: number | null;
}

export async function seedDatabase(prisma: PrismaClient, opts: { reset?: boolean } = {}): Promise<void> {
  if (opts.reset) {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE tenants, permissions RESTART IDENTITY CASCADE');
  }

  const now = at(REFERENCE_DAY, '10:14');
  const ownerPin = hashPin('1812');

  await prisma.permission.createMany({ data: PERMISSION_DEFINITIONS.map((p) => ({ key: p.key, groupName: p.group, label: p.label, hint: p.hint })) });

  await prisma.tenant.create({
    data: { id: TENANT_ID, name: 'Atasi Laundry', slug: 'atasi', legalName: 'Atasi Laundry Indonesia', status: 'active', timezone: 'Asia/Jakarta', currency: 'IDR' },
  });
  await prisma.tenantSubscription.create({
    data: { tenantId: TENANT_ID, plan: 'growth', status: 'active', startedAt: at('2026-01-01', '00:00'), endsAt: null, maxBranches: 20, maxUsers: 200, price: 0 },
  });
  await prisma.settings.create({
    data: {
      tenantId: TENANT_ID, businessName: 'Atasi Laundry', ownerName: 'Dewi Anggraini', ownerEmail: 'dewi.anggraini@atasilaundry.id', ownerPhone: '+62 811-9000-241',
      address: 'Jl. Kemang Raya No. 12, Jakarta Selatan 12730', timezone: 'Asia/Jakarta (WIB)', currency: 'IDR — Indonesian Rupiah',
      dailySummary: true, lowStockAlert: true, newTransferRequest: true, payrollReminder: true,
      whatsapp: { orderReceived: true, orderReady: true, paymentReceipt: true, pickupReminder: false },
      inventory: { lowStockOwner: true, lowStockManager: true, transferApproval: true, blockNegativeStock: true },
    },
  });

  // Roles & permission matrix
  await prisma.role.createMany({
    data: ROLE_DEFINITIONS.map((role) => ({ tenantId: TENANT_ID, key: role.key, label: role.label, description: role.description, locked: role.locked })),
  });
  await prisma.rolePermission.createMany({
    data: ROLE_DEFINITIONS.flatMap((role) =>
      PERMISSION_DEFINITIONS.map((perm) => ({
        tenantId: TENANT_ID,
        roleKey: role.key,
        permissionKey: perm.key,
        allowed: (role.allowed as readonly string[]).includes(perm.key),
      })),
    ),
  });

  // Owner account
  await prisma.user.create({
    data: {
      tenantId: TENANT_ID, id: OWNER_USER_ID, staffId: 'OWN-001', name: 'Dewi Anggraini', title: 'Owner', role: 'owner', roleKey: 'owner', branchCode: null,
      pinHash: ownerPin, pinUpdatedAt: now, email: 'dewi.anggraini@atasilaundry.id', phone: '+62 811-9000-241', joined: day('2021-03-08'), isActive: true,
    },
  });

  // Branches, devices, cashier users, employees
  const branchPinHashes: { code: string; hash: string }[] = [];
  for (let i = 0; i < BRANCHES.length; i += 1) {
    const b = BRANCHES[i]!;
    const pin = DEMO_BRANCH_PINS[b.code]!;
    const pinHash = hashPin(pin);
    branchPinHashes.push({ code: b.code, hash: pinHash });
    await prisma.branch.create({
      data: {
        tenantId: TENANT_ID, branchCode: b.code, name: b.name, city: b.city, address: b.address, phone: b.phone, openHours: '07:00–21:00 WIB', manager: b.manager,
        branchPinHash: pinHash, pinUpdatedByUserId: OWNER_USER_ID, pinUpdatedAt: now, status: 'Open', openedAt: day(b.openedAt),
      },
    });
    await prisma.device.create({
      data: { tenantId: TENANT_ID, id: uuid(200 + i), branchCode: b.code, deviceCode: `POS-${b.code}-01`, name: `POS ${b.code} 01`, platform: 'web', isActive: true, registeredByUserId: OWNER_USER_ID, registeredAt: now, lastSeenAt: now },
    });
    const isSenior = b.cashierRole === 'Senior Cashier';
    const userId = uuid(100 + i);
    await prisma.user.create({
      data: {
        tenantId: TENANT_ID, id: userId, staffId: b.cashierId, name: b.cashierName, title: b.cashierRole, role: 'employee', roleKey: isSenior ? 'senior_cashier' : 'cashier',
        branchCode: b.code, pinHash: null, email: b.cashierEmail, phone: b.cashierPhone, joined: day(b.openedAt), isActive: true,
      },
    });
    // HR employees: manager, linked cashier, then operators to match staffCount
    const employees: { id: string; name: string; email: string; phone: string; role: string; shift: string; userId: string | null }[] = [
      { id: `${b.code}-001`, name: b.manager, email: `${b.code.toLowerCase()}.manager@atasilaundry.id`, phone: b.phone, role: 'Branch Manager', shift: 'Morning · 08:00–16:00', userId: null },
      { id: b.cashierId, name: b.cashierName, email: b.cashierEmail, phone: b.cashierPhone, role: b.cashierRole, shift: 'Morning · 08:00–16:00', userId },
    ];
    const roles = ['Laundry Operator', 'Pressing & Ironing', 'Cashier', 'Laundry Operator', 'Dry Clean Specialist', 'Cashier', 'Pressing & Ironing', 'Laundry Operator', 'Laundry Operator', 'Laundry Operator'];
    for (let index = 2; index < b.staff; index += 1) {
      const isAndi = b.code === 'KMG' && index === 2;
      employees.push({
        id: isAndi ? 'KMG-014' : `${b.code}-${String(index + 20).padStart(3, '0')}`,
        name: isAndi ? 'Andi Kurniawan' : `${b.city.split(' ')[0]} Staff ${index + 1}`,
        email: isAndi ? 'andi.kurniawan@atasilaundry.id' : `${b.code.toLowerCase()}.staff${index + 1}@atasilaundry.id`,
        phone: b.phone,
        role: isAndi ? 'Laundry Operator' : roles[(index - 2) % roles.length]!,
        shift: index % 2 === 0 ? 'Morning · 08:00–16:00' : 'Afternoon · 16:00–00:00',
        userId: null,
      });
    }
    await prisma.employee.createMany({
      data: employees.map((e) => ({ tenantId: TENANT_ID, id: e.id, userId: e.userId, branchCode: b.code, name: e.name, email: e.email, phone: e.phone, role: e.role, shift: e.shift, joined: day(b.openedAt), isActive: true })),
    });
  }

  // Operational data in a transaction
  const cashierUserByBranch = new Map<string, string>();
  for (let i = 0; i < BRANCHES.length; i += 1) cashierUserByBranch.set(BRANCHES[i]!.code, uuid(100 + i));

  // Customers
  await prisma.customer.createMany({
    data: CUSTOMERS.map((c) => ({
      tenantId: TENANT_ID, id: c.id, name: c.name, phone: c.phone, phoneNormalized: digits(c.phone), email: c.email, branchCode: c.branchCode, memberId: c.memberId,
      tier: c.tier, walletBalance: c.wallet, points: c.points, visits: c.visits, lastVisit: at('2026-12-16', '09:00'), joined: at('2025-03-10', '09:00'), favoriteService: c.favorite,
      tierSince: at('2025-03-10', '09:00'), totalSpent: c.total, address: '', note: '',
    })),
  });

  // Materials & stock per branch (before services, because recipe lines reference materials)
  for (const m of MATERIALS) {
    await prisma.material.create({ data: { tenantId: TENANT_ID, id: m.id, name: m.name, unit: m.unit, minLevel: m.minLevel, costPerUnit: m.costPerUnit, usagePerWeek: m.usagePerWeek } });
    await prisma.materialStock.createMany({ data: BRANCHES.map((b) => ({ tenantId: TENANT_ID, materialId: m.id, branchCode: b.code, qty: m.stock[b.code] })) });
  }

  // Categories, services, recipes, prices
  await prisma.serviceCategory.createMany({ data: CATEGORIES.map((name, index) => ({ tenantId: TENANT_ID, name, sortOrder: index })) });
  for (const s of SERVICES) {
    await prisma.service.create({
      data: {
        tenantId: TENANT_ID, id: s.id, code: `SVC-${s.id.split('-')[1]}`, name: s.name, categoryName: s.category, price: s.price, unit: s.unit, minQty: s.minQty, turnaround: s.turnaround,
        turnaroundDays: s.turnaroundDays, active: s.active, description: s.description,
      },
    });
    if (s.recipe.length > 0) {
      await prisma.recipeLine.createMany({ data: s.recipe.map((line) => ({ tenantId: TENANT_ID, serviceId: s.id, materialId: line.materialId, qtyPerKg: line.qtyPerKg, unit: line.unit })) });
    }
    if (s.overrides) {
      await prisma.serviceBranchPrice.createMany({ data: Object.entries(s.overrides).map(([branchCode, price]) => ({ tenantId: TENANT_ID, serviceId: s.id, branchCode, price })) });
    }
  }

  // Shifts per branch (KMG open SFT-024, others closed SFT-023..SFT-017)
  const shiftByBranch = new Map<string, string>();
  for (let i = 0; i < BRANCHES.length; i += 1) {
    const b = BRANCHES[i]!;
    const isKmg = b.code === 'KMG';
    const shiftId = isKmg ? 'SFT-024' : `SFT-0${23 - i + 1}`; // SFT-023 down to SFT-017 for other branches (i=1 -> SFT-023)
    shiftByBranch.set(b.code, shiftId);
    await prisma.posShift.create({
      data: {
        tenantId: TENANT_ID, id: shiftId, branchCode: b.code, openedByUserId: cashierUserByBranch.get(b.code)!, deviceId: isKmg ? uuid(200) : null,
        cashierName: b.cashierName, terminal: `POS · ${b.code} 01`, label: 'Morning shift', status: isKmg ? ShiftStatus.Open : ShiftStatus.Closed,
        openingFloat: isKmg ? 500_000 : 300_000, countedCash: isKmg ? null : 300_000, cashDrop: isKmg ? 350_000 : 0,
        openedAt: at(REFERENCE_DAY, '08:00'), endsAt: at(REFERENCE_DAY, '16:00'), closedAt: isKmg ? null : at(REFERENCE_DAY, '16:00'),
        cashDropTime: isKmg ? at(REFERENCE_DAY, '09:30') : null, dropRef: isKmg ? 'CD-024' : '',
      },
    });
  }

  // Generic historical closed shift per branch for the synthetic order history (Jan–Dec 15), so each branch's
  // latest shift (SFT-024 open for KMG, SFT-023..017 closed demo shifts) only contains demo-day orders.
  for (const b of BRANCHES) {
    await prisma.posShift.create({
      data: {
        tenantId: TENANT_ID, id: `HST-${b.code}`, branchCode: b.code, openedByUserId: cashierUserByBranch.get(b.code)!, deviceId: null, cashierName: b.cashierName,
        terminal: `POS · ${b.code} 01`, label: 'Morning shift', status: ShiftStatus.Closed, openingFloat: 0, countedCash: 0, cashDrop: 0,
        openedAt: at('2026-01-02', '08:00'), endsAt: at('2026-01-02', '16:00'), closedAt: at('2026-01-02', '16:00'), dropRef: '',
      },
    });
  }

  // Historical closed shift for earlier KMG orders (keeps today's open shift SFT-024 limited to today's orders).
  await prisma.posShift.create({
    data: {
      tenantId: TENANT_ID, id: 'SFT-016', branchCode: 'KMG', openedByUserId: cashierUserByBranch.get('KMG')!, deviceId: null, cashierName: 'Siti Aminah',
      terminal: 'POS · KMG 01', label: 'Morning shift', status: ShiftStatus.Closed, openingFloat: 300_000, countedCash: 300_000, cashDrop: 0,
      openedAt: at('2026-12-15', '08:00'), endsAt: at('2026-12-15', '16:00'), closedAt: at('2026-12-15', '16:00'), dropRef: '',
    },
  });

  // Cash movements for KMG open shift
  await prisma.cashMovement.createMany({
    data: [
      { tenantId: TENANT_ID, id: uuid(501), shiftId: 'SFT-024', kind: CashMovementKind.opening, label: 'Opening float', sublabel: 'Modal awal shift', amount: 500_000, occurredAt: at(REFERENCE_DAY, '08:00'), createdByUserId: cashierUserByBranch.get('KMG')! },
      { tenantId: TENANT_ID, id: uuid(502), shiftId: 'SFT-024', kind: CashMovementKind.cash_drop, label: 'Cash drop', sublabel: 'Setoran kas ke brankas', amount: -350_000, occurredAt: at(REFERENCE_DAY, '09:30'), createdByUserId: cashierUserByBranch.get('KMG')! },
    ],
  });

  // Orders
  const serviceMap = new Map(SERVICES.map((s) => [s.id, s]));
  const priceFor = (serviceId: string, branchCode: string, qtyInput: number) => {
    const s = serviceMap.get(serviceId)!;
    const override = s.overrides?.[branchCode];
    const unitPrice = override ?? s.price;
    const step = s.unit === ServiceUnit.kg || s.unit === ServiceUnit.m2 ? 0.5 : 1;
    const qty = Math.max(s.minQty, Math.round(qtyInput / step) * step);
    return { serviceId, name: s.name, category: s.category, qty, unit: s.unit, unitPrice, total: Math.round(unitPrice * qty), turnaround: s.turnaround, turnaroundDays: s.turnaroundDays };
  };
  const cashbackRate: Record<string, number> = { Gold_member: 0.05, Silver_member: 0.03, Member: 0.02, Basic_member: 0.01, Non_member: 0 };

  const orderSeeds: SeedOrderInput[] = [
    { id: 'ORD-2493', branchCode: 'KMG', customerId: 'c-dinda', createdAt: at(REFERENCE_DAY, '10:12'), paidAt: at(REFERENCE_DAY, '10:14'), items: [{ serviceId: 'svc-001', qty: 4.6 }, { serviceId: 'svc-006', qty: 1 }], method: PaymentMethod.Cash, stage: ProductionStage.Received, cashReceived: 70_000 },
    { id: 'ORD-2492', branchCode: 'KMG', customerId: 'c-sarah', createdAt: at(REFERENCE_DAY, '09:42'), paidAt: at(REFERENCE_DAY, '09:44'), items: [{ serviceId: 'svc-002', qty: 3.5 }], method: PaymentMethod.QRIS, stage: ProductionStage.Washing },
    { id: 'ORD-2491', branchCode: 'KMG', customerId: null, createdAt: at(REFERENCE_DAY, '09:05'), paidAt: at(REFERENCE_DAY, '09:06'), items: [{ serviceId: 'svc-001', qty: 2.5 }], method: PaymentMethod.Cash, stage: ProductionStage.Ironing, cashReceived: 30_000 },
    { id: 'ORD-2490', branchCode: 'KMG', customerId: 'c-rizky', createdAt: at(REFERENCE_DAY, '08:50'), paidAt: at(REFERENCE_DAY, '08:52'), items: [{ serviceId: 'svc-005', qty: 3 }], method: PaymentMethod.QRIS, stage: ProductionStage.Packing },
    { id: 'ORD-2489', branchCode: 'MTG', customerId: 'c-maya', createdAt: at(REFERENCE_DAY, '09:20'), paidAt: at(REFERENCE_DAY, '09:22'), items: [{ serviceId: 'svc-004', qty: 2 }], method: PaymentMethod.Debit_Transfer, stage: ProductionStage.Washing },
    { id: 'ORD-2488', branchCode: 'DGO', customerId: 'c-budi', createdAt: at(REFERENCE_DAY, '08:40'), paidAt: at(REFERENCE_DAY, '08:42'), items: [{ serviceId: 'svc-005', qty: 4 }], method: PaymentMethod.Cash, stage: ProductionStage.Received, cashReceived: 70_000 },
    { id: 'ORD-2487', branchCode: 'KMG', customerId: 'c-dinda', createdAt: at('2026-12-15', '15:10'), paidAt: at('2026-12-15', '15:12'), completedAt: at('2026-12-15', '15:40'), items: [{ serviceId: 'svc-004', qty: 2 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 100_000 },
    { id: 'ORD-2486', branchCode: 'DGO', customerId: 'c-siti', createdAt: at('2026-12-15', '11:00'), paidAt: at('2026-12-15', '11:05'), items: [{ serviceId: 'svc-006', qty: 2 }], method: PaymentMethod.QRIS, stage: ProductionStage.Ready_for_pickup },
    { id: 'ORD-2485', branchCode: 'BSD', customerId: 'c-andi', createdAt: at('2026-12-14', '10:20'), paidAt: at('2026-12-14', '10:22'), items: [{ serviceId: 'svc-002', qty: 3 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 50_000, completedAt: at('2026-12-14', '16:00') },
    { id: 'ORD-2484', branchCode: 'KGD', customerId: null, createdAt: at('2026-12-10', '13:00'), paidAt: at('2026-12-10', '13:02'), items: [{ serviceId: 'svc-001', qty: 4 }], method: PaymentMethod.QRIS, stage: ProductionStage.Completed, completedAt: at('2026-12-11', '10:00') },
    { id: 'ORD-2483', branchCode: 'MTG', customerId: 'c-maya', createdAt: at('2026-12-08', '09:10'), paidAt: at('2026-12-08', '09:12'), items: [{ serviceId: 'svc-004', qty: 3 }, { serviceId: 'svc-005', qty: 2.5 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 150_000, completedAt: at('2026-12-09', '14:00') },
    { id: 'ORD-2482', branchCode: 'KMG', customerId: 'c-sarah', createdAt: at('2026-12-05', '10:00'), paidAt: at('2026-12-05', '10:02'), items: [{ serviceId: 'svc-001', qty: 5 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 50_000, completedAt: at('2026-12-06', '14:00') },
    { id: 'ORD-2481', branchCode: 'PDI', customerId: 'c-tania', createdAt: at('2026-12-11', '10:00'), paidAt: at('2026-12-11', '10:02'), items: [{ serviceId: 'svc-004', qty: 2 }], method: PaymentMethod.QRIS, stage: ProductionStage.Completed, completedAt: at('2026-12-12', '14:00') },
    { id: 'ORD-2480', branchCode: 'SPD', customerId: null, createdAt: at('2026-12-12', '12:00'), paidAt: at('2026-12-12', '12:02'), items: [{ serviceId: 'svc-002', qty: 3 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 30_000, completedAt: at('2026-12-13', '14:00') },
    { id: 'ORD-2479', branchCode: 'BTR', customerId: null, createdAt: at('2026-12-09', '11:00'), paidAt: at('2026-12-09', '11:02'), items: [{ serviceId: 'svc-001', qty: 3 }], method: PaymentMethod.Debit_Transfer, stage: ProductionStage.Completed, completedAt: at('2026-12-10', '14:00') },
    { id: 'ORD-2478', branchCode: 'KMG', customerId: 'c-rizky', createdAt: at('2026-11-28', '10:00'), paidAt: at('2026-11-28', '10:02'), items: [{ serviceId: 'svc-001', qty: 3 }], method: PaymentMethod.Cash, stage: ProductionStage.Completed, cashReceived: 30_000, completedAt: at('2026-11-29', '14:00') },
  ];

  for (const seed of orderSeeds) {
    const branch = BRANCHES.find((b) => b.code === seed.branchCode)!;
    const customer = seed.customerId ? CUSTOMERS.find((c) => c.id === seed.customerId)! : null;
    const tier = customer?.tier ?? MembershipTier.Non_member;
    const items = seed.items.map((line) => priceFor(line.serviceId, seed.branchCode, line.qty));
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const total = subtotal;
    const cashback = tier === MembershipTier.Non_member ? 0 : Math.round(total * (cashbackRate[tier] ?? 0));
    const maxDays = Math.max(...items.map((item) => item.turnaroundDays));
    const readyAt = maxDays <= 0 ? new Date(seed.createdAt.getTime() + 6 * 60 * 60 * 1000) : new Date(`${new Date(seed.createdAt.getTime() + 7 * 60 * 60 * 1000 + maxDays * 86400000).toISOString().slice(0, 10)}T14:00:00+07:00`);
    const method = seed.method;
    const change = method === PaymentMethod.Cash && seed.cashReceived != null ? Math.max(0, seed.cashReceived - total) : 0;
    const orderShiftId = seed.branchCode === 'KMG' && new Date(seed.createdAt.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10) !== REFERENCE_DAY
      ? 'SFT-016'
      : shiftByBranch.get(seed.branchCode)!;
    await prisma.order.create({
      data: {
        tenantId: TENANT_ID, id: seed.id, branchCode: seed.branchCode, customerId: seed.customerId, shiftId: orderShiftId, createdByUserId: cashierUserByBranch.get(seed.branchCode)!,
        cashierName: branch.cashierName, customerName: customer?.name ?? 'Walk-in customer', customerTier: tier, customerPhone: customer?.phone ?? '—', address: '',
        note: '', subtotal, discount: 0, total, paymentMethod: method, paymentStatus: seed.paymentStatus ?? PaymentStatus.Paid, stage: seed.stage,
        cashReceived: method === PaymentMethod.Cash ? (seed.cashReceived ?? total) : null, change, cashback, createdAt: seed.createdAt, readyAt,
        paidAt: seed.paidAt ?? null, completedAt: seed.completedAt ?? null, terminal: `POS · ${seed.branchCode} 01`,
      },
    });
    await prisma.orderItem.createMany({
      data: items.map((item) => ({ tenantId: TENANT_ID, orderId: seed.id, serviceId: item.serviceId, name: item.name, category: item.category, qty: item.qty, unit: item.unit, unitPrice: item.unitPrice, total: item.total, turnaround: item.turnaround })),
    });
  }

  // ------------------------------------------------------------------
  // Synthetic order history (Jan 1 – Dec 15, 2026) so dashboards, finance,
  // growth comparisons and the 12-month trend show realistic values.
  // Dec 16 is intentionally excluded so the POS demo day stays exactly the 4 seeded KMG orders.
  // ------------------------------------------------------------------
  {
    const perDayByMonth = [1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 5, 5]; // Jan..Dec (Dec only 1–15)
    const monthRevenue = new Array<number>(11).fill(0); // Jan..Nov totals (rupiah)
    const syntheticOrders: Prisma.OrderCreateManyInput[] = [];
    const syntheticItems: Prisma.OrderItemCreateManyInput[] = [];
    let seq = 3001;
    let rng = 20261216;
    const rand = (): number => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };
    const startMs = Date.UTC(2026, 0, 1);
    const endMs = Date.UTC(2026, 11, 16); // exclusive → up to 2026-12-15
    for (let ms = startMs; ms < endMs; ms += 86_400_000) {
      const dateKeyValue = new Date(ms).toISOString().slice(0, 10);
      const monthIndex = Number(dateKeyValue.slice(5, 7)) - 1;
      const count = perDayByMonth[monthIndex]!;
      for (let k = 0; k < count; k += 1) {
        const branch = BRANCHES[seq % BRANCHES.length]!;
        // December tickets are slightly larger (holiday season) so month-over-month growth stays realistic.
        const seasonal = monthIndex === 11 ? 1.15 : 1;
        const mainService = rand() < 0.75 ? 'svc-001' : 'svc-002';
        const lines: { serviceId: string; qty: number }[] = [
          { serviceId: mainService, qty: Math.round((20 + Math.floor(rand() * 17)) * seasonal) }, // 20–36 kg (family/business loads)
          { serviceId: 'svc-004', qty: Math.round((1 + Math.floor(rand() * 4)) * seasonal) }, // 1–4 pcs dry clean
        ];
        if (rand() < 0.5) lines.push({ serviceId: 'svc-006', qty: 1 });
        if (rand() < 0.15) lines.push({ serviceId: 'svc-003', qty: Math.round((8 + Math.floor(rand() * 8)) * seasonal) });
        const items = lines.map((line) => priceFor(line.serviceId, branch.code, line.qty));
        const total = items.reduce((sum, item) => sum + item.total, 0);
        const method = [PaymentMethod.Cash, PaymentMethod.QRIS, PaymentMethod.Debit_Transfer][Math.floor(rand() * 3)]!;
        const hour = 8 + Math.floor(rand() * 11);
        const minute = Math.floor(rand() * 60);
        const createdAt = new Date(`${dateKeyValue}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`);
        const paidAt = new Date(createdAt.getTime() + 2 * 60_000);
        const completedAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
        const orderId = `ORD-${seq}`;
        seq += 1;
        if (monthIndex < 11) monthRevenue[monthIndex] = (monthRevenue[monthIndex] ?? 0) + total;
        const shiftId = `HST-${branch.code}`;
        syntheticOrders.push({
          tenantId: TENANT_ID, id: orderId, branchCode: branch.code, customerId: null, shiftId, createdByUserId: cashierUserByBranch.get(branch.code)!,
          cashierName: branch.cashierName, customerName: 'Walk-in customer', customerTier: MembershipTier.Non_member, customerPhone: '—', address: '', note: '',
          subtotal: total, discount: 0, total, paymentMethod: method, paymentStatus: PaymentStatus.Paid, stage: ProductionStage.Completed,
          cashReceived: method === PaymentMethod.Cash ? total : null, change: 0, cashback: 0, createdAt, readyAt: createdAt, paidAt, completedAt,
          terminal: `POS · ${branch.code} 01`,
        });
        for (const item of items) {
          syntheticItems.push({
            tenantId: TENANT_ID, orderId, serviceId: item.serviceId, name: item.name, category: item.category, qty: item.qty, unit: item.unit,
            unitPrice: item.unitPrice, total: item.total, turnaround: item.turnaround,
          });
        }
      }
    }
    for (let i = 0; i < syntheticOrders.length; i += 1000) await prisma.order.createMany({ data: syntheticOrders.slice(i, i + 1000) });
    for (let i = 0; i < syntheticItems.length; i += 1000) await prisma.orderItem.createMany({ data: syntheticItems.slice(i, i + 1000) });

    // Monthly payroll & operating expenses for Jan–Nov so the 12-month P&L is coherent
    // (payroll ≈ 35% of revenue, operating expenses ≈ 13%).
    const payrollNames = [
      { employeeId: 'KMG-009', branchCode: 'KMG', name: 'Siti Aminah', share: 0.29 },
      { employeeId: 'KMG-014', branchCode: 'KMG', name: 'Andi Kurniawan', share: 0.22 },
      { employeeId: 'DGO-002', branchCode: 'DGO', name: 'Ayu Lestari', share: 0.25 },
      { employeeId: 'MTG-002', branchCode: 'MTG', name: 'Bima Pratama', share: 0.24 },
    ];
    const historySalaries: Prisma.SalaryRecordCreateManyInput[] = [];
    const historyExpenses: Prisma.ExpenseCreateManyInput[] = [];
    for (let m = 0; m < 11; m += 1) {
      const monthKey = `2026-${String(m + 1).padStart(2, '0')}`;
      const revenue = monthRevenue[m] ?? 0;
      const payrollTarget = Math.round(revenue * 0.35);
      let allocated = 0;
      payrollNames.forEach((person, index) => {
        const amount = index === payrollNames.length - 1 ? payrollTarget - allocated : Math.round(payrollTarget * person.share);
        allocated += amount;
        historySalaries.push({
          tenantId: TENANT_ID, id: `SAL-${String(100 + m * 4 + index).padStart(4, '0')}`, branchCode: person.branchCode, employeeId: person.employeeId, employeeName: person.name,
          amount, payDate: day(`${monthKey}-25`), note: 'Gaji bulanan', recordedByUserId: OWNER_USER_ID,
        });
      });
      const rent = Math.round(revenue * 0.08);
      const utilities = Math.round(revenue * 0.05);
      historyExpenses.push(
        { tenantId: TENANT_ID, id: `EXP-${String(100 + m * 2).padStart(4, '0')}`, branchCode: null, label: 'Sewa & utilitas bulanan', category: 'Rent & utilities', amount: rent, expenseDate: day(`${monthKey}-05`), note: '', recordedByUserId: OWNER_USER_ID },
        { tenantId: TENANT_ID, id: `EXP-${String(101 + m * 2).padStart(4, '0')}`, branchCode: null, label: 'Listrik & air bulanan', category: 'Water & electricity', amount: utilities, expenseDate: day(`${monthKey}-10`), note: '', recordedByUserId: OWNER_USER_ID },
      );
    }
    await prisma.salaryRecord.createMany({ data: historySalaries });
    await prisma.expense.createMany({ data: historyExpenses });
  }

  // Owner stock ledger, salary ledger, expenses
  const stockRecs = [
    { id: 'STK-0030', branchCode: 'KMG', materialId: 'mat-detergen', materialName: 'Detergen Powder', qty: 30, unit: 'kg', price: 30000, date: '2026-12-15', note: 'Restok mingguan' },
    { id: 'STK-0029', branchCode: 'KMG', materialId: 'mat-pewangi', materialName: 'Pewangi & Softener', qty: 20, unit: 'L', price: 42000, date: '2026-12-15', note: 'Stok awal bulan' },
    { id: 'STK-0028', branchCode: 'DGO', materialId: 'mat-detergen', materialName: 'Detergen Powder', qty: 25, unit: 'kg', price: 29000, date: '2026-12-14', note: 'Restok mingguan' },
    { id: 'STK-0027', branchCode: 'MTG', materialId: 'mat-plastik', materialName: 'Plastik Packing', qty: 12, unit: 'roll', price: 45000, date: '2026-12-03', note: 'Kemasan satuan' },
    { id: 'STK-0026', branchCode: 'KMG', materialId: 'mat-detergen', materialName: 'Detergen Powder', qty: 25, unit: 'kg', price: 30000, date: '2026-11-24', note: 'Restok akhir bulan' },
    { id: 'STK-0025', branchCode: 'BSD', materialId: 'mat-solvent', materialName: 'Dry Clean Solvent', qty: 6, unit: 'L', price: 72000, date: '2026-11-08', note: '' },
  ];
  await prisma.branchStockRecord.createMany({
    data: stockRecs.map((r) => ({ tenantId: TENANT_ID, id: r.id, branchCode: r.branchCode, materialId: r.materialId, materialName: r.materialName, qty: r.qty, unit: r.unit, price: r.price, recordDate: day(r.date), note: r.note, recordedByUserId: OWNER_USER_ID })),
  });

  const salaryRecs = [
    { id: 'SAL-0018', branchCode: 'KMG', employeeId: 'KMG-009', name: 'Siti Aminah', amount: 5_500_000, date: '2026-12-01', note: 'Gaji November' },
    { id: 'SAL-0017', branchCode: 'KMG', employeeId: 'KMG-014', name: 'Andi Kurniawan', amount: 4_200_000, date: '2026-12-01', note: 'Gaji November' },
    { id: 'SAL-0016', branchCode: 'DGO', employeeId: 'DGO-002', name: 'Ayu Lestari', amount: 4_600_000, date: '2026-12-01', note: 'Gaji November' },
    { id: 'SAL-0015', branchCode: 'MTG', employeeId: 'MTG-002', name: 'Bima Pratama', amount: 4_500_000, date: '2026-12-01', note: 'Gaji November' },
  ];
  await prisma.salaryRecord.createMany({
    data: salaryRecs.map((r) => ({ tenantId: TENANT_ID, id: r.id, branchCode: r.branchCode, employeeId: r.employeeId, employeeName: r.name, amount: r.amount, payDate: day(r.date), note: r.note, recordedByUserId: OWNER_USER_ID })),
  });

  await prisma.expense.createMany({
    data: [
      { tenantId: TENANT_ID, id: 'EXP-002', branchCode: 'KMG', label: 'Listrik Desember', category: 'Water & electricity', amount: 1_250_000, expenseDate: day('2026-12-10'), note: 'Token listrik', recordedByUserId: OWNER_USER_ID },
      { tenantId: TENANT_ID, id: 'EXP-001', branchCode: null, label: 'Iklan Instagram', category: 'Marketing & admin', amount: 750_000, expenseDate: day('2026-12-05'), note: 'Promo akhir tahun', recordedByUserId: OWNER_USER_ID },
    ],
  });

  // Inventory movements & transfers
  await prisma.transfer.createMany({
    data: [
      { tenantId: TENANT_ID, id: 'TRF-0241', fromCode: 'KMG', toCode: 'DGO', status: TransferStatus.Pending, requestedByUserId: OWNER_USER_ID, requestedAt: at('2026-12-15', '14:00'), note: 'Kebutuhan restok Dago' },
      { tenantId: TENANT_ID, id: 'TRF-0240', fromCode: 'KMG', toCode: 'MTG', status: TransferStatus.Approved, requestedByUserId: OWNER_USER_ID, requestedAt: at('2026-12-14', '09:00'), approvedByUserId: OWNER_USER_ID, approvedAt: at('2026-12-14', '09:30'), note: 'Kemasan satuan' },
    ],
  });
  await prisma.transferItem.createMany({
    data: [
      { tenantId: TENANT_ID, transferId: 'TRF-0241', materialId: 'mat-detergen', qty: 5 },
      { tenantId: TENANT_ID, transferId: 'TRF-0240', materialId: 'mat-plastik', qty: 2 },
    ],
  });
  await prisma.stockMovement.createMany({
    data: [
      { tenantId: TENANT_ID, id: 'mv-099', branchCode: 'KMG', materialId: 'mat-detergen', type: StockMovementType.Stock_in, qty: 30, reference: 'INV-1224 · PT Sumber Kimia', supplier: 'PT Sumber Kimia', invoice: 'INV-1224', recordedByUserId: OWNER_USER_ID, occurredAt: at('2026-12-15', '10:00') },
      { tenantId: TENANT_ID, id: 'mv-098', branchCode: 'KMG', materialId: 'mat-pewangi', type: StockMovementType.Stock_in, qty: 20, reference: 'INV-1223 · PT Sumber Kimia', supplier: 'PT Sumber Kimia', invoice: 'INV-1223', recordedByUserId: OWNER_USER_ID, occurredAt: at('2026-12-15', '10:00') },
      { tenantId: TENANT_ID, id: 'mv-097', branchCode: 'KMG', toBranchCode: 'MTG', materialId: 'mat-plastik', transferId: 'TRF-0240', type: StockMovementType.Transfer, qty: 2, reference: 'TRF-0240 · Approved', recordedByUserId: OWNER_USER_ID, occurredAt: at('2026-12-14', '09:00') },
    ],
  });

  // Payroll run
  await prisma.payrollRun.create({
    data: { tenantId: TENANT_ID, id: uuid(300), status: PayrollStatus.Scheduled, scheduledFor: day('2026-12-28'), baseTotal: 19_800_000, allowancesTotal: 2_600_000, overtimeTotal: 2_200_000, overtimeHours: 184, total: 24_600_000, employeeCount: 72 },
  });

  // Attendance for today (a few staff rows)
  await prisma.attendance.createMany({
    data: [
      { tenantId: TENANT_ID, employeeId: 'KMG-009', workDate: day(REFERENCE_DAY), status: AttendanceStatus.Present, clockIn: at(REFERENCE_DAY, '07:52') },
      { tenantId: TENANT_ID, employeeId: 'KMG-014', workDate: day(REFERENCE_DAY), status: AttendanceStatus.Late, clockIn: at(REFERENCE_DAY, '08:14') },
      { tenantId: TENANT_ID, employeeId: 'DGO-002', workDate: day(REFERENCE_DAY), status: AttendanceStatus.Present, clockIn: at(REFERENCE_DAY, '07:55') },
    ],
  });

  // Counters (next IDs continue from the seeded values)
  await prisma.counter.createMany({
    data: [
      { tenantId: TENANT_ID, name: 'order', value: 2493 },
      { tenantId: TENANT_ID, name: 'movement', value: 99 },
      { tenantId: TENANT_ID, name: 'service', value: 9 },
      { tenantId: TENANT_ID, name: 'transfer', value: 241 },
      { tenantId: TENANT_ID, name: 'stock_record', value: 30 },
      { tenantId: TENANT_ID, name: 'salary_record', value: 18 },
      { tenantId: TENANT_ID, name: 'expense', value: 2 },
      { tenantId: TENANT_ID, name: 'customer', value: 602 },
      { tenantId: TENANT_ID, name: 'shift', value: 24 },
    ],
  });
}
