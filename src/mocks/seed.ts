import { defaultRoles } from '@/constants/access';
import { addDays, addMinutes } from '@/lib/format';
import { computeTotals, estimateReady, priceLine } from '@/lib/pricing';
import type {
  Branch,
  BranchStockRecord,
  Customer,
  Employee,
  LaundryService,
  Material,
  MembershipTier,
  Order,
  OrderItem,
  OwnerSettings,
  PayrollState,
  PosShiftSummary,
  ProductionStage,
  RecordedExpense,
  SalaryRecord,
  StockMovement,
  Transfer,
} from '@/types/domain';

export interface ShiftRecord {
  shiftId: string;
  cashier: string;
  branchCode: string;
  terminal: string;
  label: string;
  openedAt: string;
  endsAt: string;
  openingFloat: number;
  cashDrop: number;
  cashDropTime: string;
  dropRef: string;
  status: 'Open' | 'Closed';
  countedCash: number | null;
  closedAt: string | null;
}

export interface MockDb {
  branches: Branch[];
  customers: Customer[];
  services: LaundryService[];
  categories: string[];
  materials: Material[];
  movements: StockMovement[];
  transfers: Transfer[];
  orders: Order[];
  employees: Employee[];
  settings: OwnerSettings;
  expenses: RecordedExpense[];
  stockRecords: BranchStockRecord[];
  salaryRecords: SalaryRecord[];
  payroll: PayrollState;
  shift: ShiftRecord;
  latestReceiptOrderId: string;
  nextOrderSeq: number;
  nextStockSeq: number;
  nextSalarySeq: number;
  nextTransferSeq: number;
  nextExpenseSeq: number;
  nextServiceSeq: number;
  nextMovementSeq: number;
  nextCustomerSeq: number;
  pins: { owner: string };
}

export const OPENING_FLOAT = 500_000;
export const CASH_DROP = 150_000;
const TODAY = '2026-12-16';

function at(day: string, time: string): string {
  return `${day}T${time}:00+07:00`;
}

function t(_day: string, time: string): string {
  return at(TODAY, time);
}

const dayOffset = (time: string) => `2026-12-16T${time}:00+07:00`;

/* ------------------------------------------------------------------ */
/* Branches                                                            */
/* ------------------------------------------------------------------ */

const branches: Branch[] = [
  {
    code: 'KMG',
    name: 'Atasi Kemang',
    city: 'Jakarta Selatan',
    address: 'Jl. Kemang Raya No. 12, Jakarta Selatan 12730',
    phone: '+62 21 5088 1234',
    openHours: '07:00–21:00 WIB',
    manager: 'Rina Kartika',
    pin: '2401',
    staffCount: 12,
    orders: 412,
    revenueJt: 16.8,
    customers: 1180,
    activeOrders: 3,
    completedOrders: 409,
    expensesJt: 9.6,
    payrollJt: 4.2,
    operatingJt: 5.4,
    openedAt: '2021-03-08',
    status: 'Open',
  },
  {
    code: 'DGO',
    name: 'Atasi Dago',
    city: 'Bandung',
    address: 'Jl. Ir. H. Juanda No. 88, Bandung 40135',
    phone: '+62 22 2504 8812',
    openHours: '07:00–21:00 WIB',
    manager: 'Melati Kusuma',
    pin: '3182',
    staffCount: 10,
    orders: 356,
    revenueJt: 13.9,
    customers: 760,
    activeOrders: 3,
    completedOrders: 353,
    expensesJt: 8.0,
    payrollJt: 3.4,
    operatingJt: 4.6,
    openedAt: '2021-11-20',
    status: 'Open',
  },
  {
    code: 'MTG',
    name: 'Atasi Menteng',
    city: 'Jakarta Pusat',
    address: 'Jl. HOS Cokroaminoto No. 41, Jakarta Pusat 10350',
    phone: '+62 21 3190 4421',
    openHours: '07:00–21:00 WIB',
    manager: 'Yusuf Maulana',
    pin: '4726',
    staffCount: 9,
    orders: 298,
    revenueJt: 10.4,
    customers: 640,
    activeOrders: 2,
    completedOrders: 296,
    expensesJt: 6.6,
    payrollJt: 3.0,
    operatingJt: 3.6,
    openedAt: '2022-02-14',
    status: 'Open',
  },
  {
    code: 'SPD',
    name: 'Atasi Senopati',
    city: 'Jakarta Selatan',
    address: 'Jl. Senopati No. 57, Jakarta Selatan 12190',
    phone: '+62 21 5792 3310',
    openHours: '07:00–21:00 WIB',
    manager: 'Bagas Nugroho',
    pin: '5308',
    staffCount: 9,
    orders: 244,
    revenueJt: 9.8,
    customers: 560,
    activeOrders: 0,
    completedOrders: 244,
    expensesJt: 6.4,
    payrollJt: 3.0,
    operatingJt: 3.4,
    openedAt: '2022-06-01',
    status: 'Open',
  },
  {
    code: 'PDI',
    name: 'Atasi Pondok Indah',
    city: 'Jakarta Selatan',
    address: 'Jl. Metro Pondok Indah No. 9, Jakarta Selatan 12310',
    phone: '+62 21 7590 2214',
    openHours: '07:00–21:00 WIB',
    manager: 'Citra Maharani',
    pin: '6145',
    staffCount: 8,
    orders: 206,
    revenueJt: 8.2,
    customers: 520,
    activeOrders: 0,
    completedOrders: 206,
    expensesJt: 5.6,
    payrollJt: 2.8,
    operatingJt: 2.8,
    openedAt: '2022-09-12',
    status: 'Open',
  },
  {
    code: 'BSD',
    name: 'Atasi BSD',
    city: 'Tangerang',
    address: 'Jl. Pahlawan Seribu No. 21, Tangerang Selatan 15322',
    phone: '+62 21 5312 7740',
    openHours: '07:00–21:00 WIB',
    manager: 'Lestari Wulandari',
    pin: '7260',
    staffCount: 9,
    orders: 218,
    revenueJt: 7.5,
    customers: 560,
    activeOrders: 1,
    completedOrders: 217,
    expensesJt: 5.8,
    payrollJt: 3.0,
    operatingJt: 2.8,
    openedAt: '2023-01-09',
    status: 'Open',
  },
  {
    code: 'BTR',
    name: 'Atasi Bintaro',
    city: 'Tangerang Selatan',
    address: 'Jl. Bintaro Utama 3A No. 18, Tangerang Selatan 15225',
    phone: '+62 21 7486 1190',
    openHours: '07:00–21:00 WIB',
    manager: 'Hendra Wijaya',
    pin: '8354',
    staffCount: 8,
    orders: 168,
    revenueJt: 6.4,
    customers: 520,
    activeOrders: 0,
    completedOrders: 168,
    expensesJt: 5.3,
    payrollJt: 2.8,
    operatingJt: 2.5,
    openedAt: '2023-05-22',
    status: 'Open',
  },
  {
    code: 'KGD',
    name: 'Atasi Kelapa Gading',
    city: 'Jakarta Utara',
    address: 'Jl. Boulevard Raya Blok LA2 No. 6, Jakarta Utara 14240',
    phone: '+62 21 4520 8871',
    openHours: '07:00–21:00 WIB',
    manager: 'Maya Sari',
    pin: '9417',
    staffCount: 7,
    orders: 146,
    revenueJt: 5.6,
    customers: 500,
    activeOrders: 0,
    completedOrders: 146,
    expensesJt: 4.7,
    payrollJt: 2.4,
    operatingJt: 2.3,
    openedAt: '2023-10-03',
    status: 'Open',
  },
];

/* ------------------------------------------------------------------ */
/* Services                                                            */
/* ------------------------------------------------------------------ */

const services: LaundryService[] = [
  {
    id: 'svc-001',
    code: 'SVC-001',
    name: 'Cuci Kering Lipat',
    category: 'Wash & Fold',
    price: 7500,
    unit: 'kg',
    minQty: 2,
    turnaround: '2–3 days',
    turnaroundDays: 2,
    active: true,
    description: 'Everyday laundry, washed, dried, and neatly folded.',
    recipe: [
      { materialId: 'mat-detergen', qtyPerKg: 0.02, unit: 'kg' },
      { materialId: 'mat-pewangi', qtyPerKg: 0.01, unit: 'L' },
      { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: 'roll' },
    ],
    branchOverrides: {},
  },
  {
    id: 'svc-002',
    code: 'SVC-002',
    name: 'Cuci Kering Setrika',
    category: 'Wash & Fold',
    price: 8500,
    unit: 'kg',
    minQty: 2,
    turnaround: '3 days',
    turnaroundDays: 3,
    active: true,
    description: 'Washed, dried, and pressed for a crisp, ready-to-wear finish.',
    recipe: [
      { materialId: 'mat-detergen', qtyPerKg: 0.02, unit: 'kg' },
      { materialId: 'mat-pewangi', qtyPerKg: 0.01, unit: 'L' },
      { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: 'roll' },
    ],
    branchOverrides: {},
  },
  {
    id: 'svc-003',
    code: 'SVC-003',
    name: 'Setrika Saja',
    category: 'Ironing',
    price: 5000,
    unit: 'kg',
    minQty: 2,
    turnaround: '1–2 days',
    turnaroundDays: 1,
    active: true,
    description: 'Professional pressing for already-clean clothes and uniforms.',
    recipe: [],
    branchOverrides: {},
  },
  {
    id: 'svc-004',
    code: 'SVC-004',
    name: 'Dry Clean',
    category: 'Dry Clean',
    price: 25000,
    unit: 'pcs',
    minQty: 1,
    turnaround: '3–4 days',
    turnaroundDays: 3,
    active: true,
    description: 'Gentle solvent care for suits, dresses, and delicate fabrics.',
    recipe: [
      { materialId: 'mat-solvent', qtyPerKg: 0.15, unit: 'L' },
      { materialId: 'mat-plastik', qtyPerKg: 0.05, unit: 'roll' },
    ],
    branchOverrides: {},
  },
  {
    id: 'svc-005',
    code: 'SVC-005',
    name: 'Express Wash',
    category: 'Express',
    price: 15000,
    unit: 'kg',
    minQty: 2.5,
    turnaround: '6–8 hours',
    turnaroundDays: 0,
    active: true,
    description: 'Same-day wash and fold, ready for pickup in 6–8 hours.',
    recipe: [
      { materialId: 'mat-detergen', qtyPerKg: 0.025, unit: 'kg' },
      { materialId: 'mat-plastik', qtyPerKg: 0.01, unit: 'roll' },
    ],
    branchOverrides: { MTG: 16000, SPD: 16000, PDI: 17000, BTR: 14000, KGD: 16000 },
  },
  {
    id: 'svc-006',
    code: 'SVC-006',
    name: 'Bed Cover',
    category: 'Home Textile',
    price: 30000,
    unit: 'pcs',
    minQty: 1,
    turnaround: '2–3 days',
    turnaroundDays: 2,
    active: true,
    description: 'Deep clean for bed covers, blankets, duvets, and pillows.',
    recipe: [],
    branchOverrides: {},
  },
  {
    id: 'svc-007',
    code: 'SVC-007',
    name: 'Karpet & Permadani',
    category: 'Home Textile',
    price: 22000,
    unit: 'm²',
    minQty: 2,
    turnaround: '4–5 days',
    turnaroundDays: 4,
    active: true,
    description: 'Deep extraction for rugs, carpets, and prayer mats.',
    recipe: [],
    branchOverrides: {},
  },
  {
    id: 'svc-008',
    code: 'SVC-008',
    name: 'Gorden',
    category: 'Home Textile',
    price: 18000,
    unit: 'kg',
    minQty: 3,
    turnaround: '3–4 days',
    turnaroundDays: 3,
    active: true,
    description: 'Curtain deep clean with gentle drying and a steam finish.',
    recipe: [],
    branchOverrides: {},
  },
  {
    id: 'svc-009',
    code: 'SVC-009',
    name: 'Sepatu & Tas',
    category: 'Add-ons',
    price: 35000,
    unit: 'pair',
    minQty: 1,
    turnaround: '3 days',
    turnaroundDays: 3,
    active: false,
    description: 'Hand cleaning for sneakers, leather shoes, and bags.',
    recipe: [],
    branchOverrides: {},
  },
];

const categories = ['Wash & Fold', 'Ironing', 'Dry Clean', 'Express', 'Home Textile', 'Add-ons'];

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

const materials: Material[] = [
  {
    id: 'mat-detergen',
    name: 'Detergen Powder',
    unit: 'kg',
    minLevel: 40,
    costPerUnit: 30000,
    usagePerWeek: 28,
    stock: { KMG: 86, DGO: 34, MTG: 52, SPD: 48, PDI: 29, BSD: 55, BTR: 46, KGD: 44 },
  },
  {
    id: 'mat-pewangi',
    name: 'Pewangi & Softener',
    unit: 'L',
    minLevel: 20,
    costPerUnit: 42000,
    usagePerWeek: 11,
    stock: { KMG: 44, DGO: 26, MTG: 18, SPD: 24, PDI: 25, BSD: 28, BTR: 15, KGD: 21 },
  },
  {
    id: 'mat-bleach',
    name: 'Pemutih (Bleach)',
    unit: 'L',
    minLevel: 12,
    costPerUnit: 15000,
    usagePerWeek: 4,
    stock: { KMG: 22, DGO: 14, MTG: 16, SPD: 9, PDI: 14, BSD: 15, BTR: 13, KGD: 12 },
  },
  {
    id: 'mat-soda',
    name: 'Soda Ash',
    unit: 'kg',
    minLevel: 10,
    costPerUnit: 20000,
    usagePerWeek: 3,
    stock: { KMG: 18, DGO: 12, MTG: 11, SPD: 13, PDI: 8, BSD: 14, BTR: 9, KGD: 10 },
  },
  {
    id: 'mat-plastik',
    name: 'Plastik Packing',
    unit: 'roll',
    minLevel: 8,
    costPerUnit: 45000,
    usagePerWeek: 6,
    stock: { KMG: 24, DGO: 14, MTG: 10, SPD: 12, PDI: 16, BSD: 13, BTR: 11, KGD: 7 },
  },
  {
    id: 'mat-hanger',
    name: 'Hanger',
    unit: 'pcs',
    minLevel: 100,
    costPerUnit: 1200,
    usagePerWeek: 40,
    stock: { KMG: 420, DGO: 160, MTG: 150, SPD: 180, PDI: 190, BSD: 170, BTR: 140, KGD: 120 },
  },
  {
    id: 'mat-solvent',
    name: 'Dry Clean Solvent',
    unit: 'L',
    minLevel: 15,
    costPerUnit: 75000,
    usagePerWeek: 6,
    stock: { KMG: 30, DGO: 20, MTG: 22, SPD: 18, PDI: 20, BSD: 24, BTR: 12, KGD: 16 },
  },
];

const d15 = '2026-12-15';
const d14 = '2026-12-14';
const d13 = '2026-12-13';
const d12 = '2026-12-12';

const movements: StockMovement[] = [
  { id: 'mv-001', date: t('16 Dec', '10:02'), type: 'Stock out', branchCode: 'KMG', materialId: 'mat-detergen', qty: 12, reference: 'Production · 16 Dec', recordedBy: 'Rina Kartika', note: 'Today’s production batch' },
  { id: 'mv-002', date: at(TODAY, '09:40'), type: 'Stock in', branchCode: 'KMG', materialId: 'mat-detergen', qty: 40, reference: 'INV-8821 · PT Bersih Sentosa', recordedBy: 'Rina Kartika', note: 'Monthly detergent restock for Kemang. Delivered 09:35 WIB.' },
  { id: 'mv-003', date: at(TODAY, '09:20'), type: 'Transfer', branchCode: 'KMG', toBranchCode: 'DGO', materialId: 'mat-detergen', qty: 20, reference: 'TRF-0241 · Pending', recordedBy: 'Rina Kartika' },
  { id: 'mv-004', date: at(d15, '16:40'), type: 'Transfer', branchCode: 'BSD', toBranchCode: 'BTR', materialId: 'mat-pewangi', qty: 10, reference: 'TRF-0240 · Approved', recordedBy: 'Lestari Wulandari' },
  { id: 'mv-005', date: at(d15, '15:10'), type: 'Transfer', branchCode: 'BSD', toBranchCode: 'BTR', materialId: 'mat-soda', qty: 4, reference: 'TRF-0240 · Approved', recordedBy: 'Lestari Wulandari' },
  { id: 'mv-006', date: at(d15, '14:05'), type: 'Transfer', branchCode: 'MTG', toBranchCode: 'SPD', materialId: 'mat-bleach', qty: 5, reference: 'TRF-0239 · Received', recordedBy: 'Bagas Nugroho' },
  { id: 'mv-007', date: at(d15, '14:30'), type: 'Stock out', branchCode: 'KMG', materialId: 'mat-pewangi', qty: 2, reference: 'Production · 15 Dec', recordedBy: 'Rina Kartika' },
  { id: 'mv-008', date: at(d15, '11:15'), type: 'Stock out', branchCode: 'MTG', materialId: 'mat-pewangi', qty: 8, reference: 'Production · 15 Dec', recordedBy: 'Yusuf Maulana' },
  { id: 'mv-009', date: at(d15, '09:30'), type: 'Stock in', branchCode: 'BTR', materialId: 'mat-pewangi', qty: 12, reference: 'INV-8814 · PT Bersih Sentosa', recordedBy: 'Hendra Wijaya' },
  { id: 'mv-010', date: at(d14, '16:20'), type: 'Transfer', branchCode: 'KMG', toBranchCode: 'PDI', materialId: 'mat-plastik', qty: 1, reference: 'TRF-0238 · Received', recordedBy: 'Citra Maharani' },
  { id: 'mv-011', date: at(d14, '15:05'), type: 'Transfer', branchCode: 'KMG', toBranchCode: 'PDI', materialId: 'mat-detergen', qty: 15, reference: 'TRF-0238 · Received', recordedBy: 'Citra Maharani' },
  { id: 'mv-012', date: at(d14, '10:15'), type: 'Stock in', branchCode: 'SPD', materialId: 'mat-bleach', qty: 10, reference: 'INV-8802 · PT Bersih Sentosa', recordedBy: 'Bagas Nugroho' },
  { id: 'mv-013', date: at(d14, '10:05'), type: 'Stock in', branchCode: 'DGO', materialId: 'mat-detergen', qty: 30, reference: 'INV-8808 · PT Bersih Sentosa', recordedBy: 'Melati Kusuma' },
  { id: 'mv-014', date: at(d14, '09:10'), type: 'Stock out', branchCode: 'KGD', materialId: 'mat-plastik', qty: 5, reference: 'Production · 14 Dec', recordedBy: 'Maya Sari' },
  { id: 'mv-015', date: at(d13, '15:10'), type: 'Stock out', branchCode: 'DGO', materialId: 'mat-detergen', qty: 10, reference: 'Production · 13 Dec', recordedBy: 'Melati Kusuma' },
  { id: 'mv-016', date: at(d13, '13:15'), type: 'Transfer', branchCode: 'DGO', toBranchCode: 'KGD', materialId: 'mat-pewangi', qty: 6, reference: 'TRF-0237 · Received', recordedBy: 'Maya Sari' },
  { id: 'mv-017', date: at(d12, '17:30'), type: 'Transfer', branchCode: 'BSD', toBranchCode: 'BTR', materialId: 'mat-hanger', qty: 60, reference: 'TRF-0236 · Received', recordedBy: 'Hendra Wijaya' },
  { id: 'mv-018', date: at(d12, '09:20'), type: 'Stock in', branchCode: 'MTG', materialId: 'mat-detergen', qty: 25, reference: 'INV-8796 · PT Bersih Sentosa', recordedBy: 'Yusuf Maulana' },
];

const transfers: Transfer[] = [
  {
    id: 'TRF-0241',
    fromCode: 'KMG',
    toCode: 'DGO',
    items: [{ materialId: 'mat-detergen', qty: 20 }],
    requestedBy: 'Rina Kartika',
    requestedAt: at(TODAY, '09:20'),
    status: 'Pending',
    note: 'For Dago weekend batch. Please send with the Thursday courier.',
  },
  {
    id: 'TRF-0240',
    fromCode: 'BSD',
    toCode: 'BTR',
    items: [
      { materialId: 'mat-pewangi', qty: 10 },
      { materialId: 'mat-soda', qty: 4 },
    ],
    requestedBy: 'Lestari Wulandari',
    requestedAt: at(d15, '15:10'),
    status: 'Approved',
    approvedBy: 'Dewi Anggraini',
    approvedAt: at(d15, '16:40'),
    note: 'Bintaro stock is below minimum for the weekend queue.',
  },
  {
    id: 'TRF-0239',
    fromCode: 'MTG',
    toCode: 'SPD',
    items: [{ materialId: 'mat-bleach', qty: 5 }],
    requestedBy: 'Yusuf Maulana',
    requestedAt: at(d15, '11:30'),
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: at(d15, '12:05'),
    receivedBy: 'Bagas Nugroho',
    receivedAt: at(d15, '14:05'),
  },
  {
    id: 'TRF-0238',
    fromCode: 'KMG',
    toCode: 'PDI',
    items: [
      { materialId: 'mat-detergen', qty: 15 },
      { materialId: 'mat-plastik', qty: 1 },
    ],
    requestedBy: 'Rina Kartika',
    requestedAt: at(d14, '10:15'),
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: at(d14, '11:02'),
    receivedBy: 'Citra Maharani',
    receivedAt: at(d14, '16:20'),
  },
  {
    id: 'TRF-0237',
    fromCode: 'DGO',
    toCode: 'KGD',
    items: [{ materialId: 'mat-pewangi', qty: 6 }],
    requestedBy: 'Melati Kusuma',
    requestedAt: at(d13, '09:40'),
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: at(d13, '10:15'),
    receivedBy: 'Maya Sari',
    receivedAt: at(d13, '13:15'),
  },
  {
    id: 'TRF-0236',
    fromCode: 'BSD',
    toCode: 'BTR',
    items: [{ materialId: 'mat-hanger', qty: 60 }],
    requestedBy: 'Lestari Wulandari',
    requestedAt: at(d12, '14:05'),
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: at(d12, '14:40'),
    receivedBy: 'Hendra Wijaya',
    receivedAt: at(d12, '17:30'),
  },
  {
    id: 'TRF-0235',
    fromCode: 'MTG',
    toCode: 'SPD',
    items: [{ materialId: 'mat-solvent', qty: 4 }],
    requestedBy: 'Yusuf Maulana',
    requestedAt: '2026-12-11T10:25:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-11T11:00:00+07:00',
    receivedBy: 'Bagas Nugroho',
    receivedAt: '2026-12-11T15:50:00+07:00',
  },
  {
    id: 'TRF-0234',
    fromCode: 'KMG',
    toCode: 'DGO',
    items: [{ materialId: 'mat-plastik', qty: 6 }],
    requestedBy: 'Rina Kartika',
    requestedAt: '2026-12-10T09:15:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-10T09:50:00+07:00',
    receivedBy: 'Melati Kusuma',
    receivedAt: '2026-12-10T14:40:00+07:00',
  },
  {
    id: 'TRF-0233',
    fromCode: 'KGD',
    toCode: 'BTR',
    items: [{ materialId: 'mat-plastik', qty: 4 }],
    requestedBy: 'Maya Sari',
    requestedAt: '2026-12-09T10:05:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-09T10:45:00+07:00',
    receivedBy: 'Hendra Wijaya',
    receivedAt: '2026-12-09T14:10:00+07:00',
  },
  {
    id: 'TRF-0232',
    fromCode: 'PDI',
    toCode: 'KMG',
    items: [{ materialId: 'mat-solvent', qty: 3 }],
    requestedBy: 'Citra Maharani',
    requestedAt: '2026-12-08T11:15:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-08T12:00:00+07:00',
    receivedBy: 'Rina Kartika',
    receivedAt: '2026-12-08T15:30:00+07:00',
  },
  {
    id: 'TRF-0231',
    fromCode: 'SPD',
    toCode: 'MTG',
    items: [{ materialId: 'mat-soda', qty: 5 }],
    requestedBy: 'Bagas Nugroho',
    requestedAt: '2026-12-07T08:50:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-07T09:30:00+07:00',
    receivedBy: 'Yusuf Maulana',
    receivedAt: '2026-12-07T11:45:00+07:00',
  },
  {
    id: 'TRF-0230',
    fromCode: 'DGO',
    toCode: 'SPD',
    items: [{ materialId: 'mat-hanger', qty: 40 }],
    requestedBy: 'Melati Kusuma',
    requestedAt: '2026-12-05T10:10:00+07:00',
    status: 'Received',
    approvedBy: 'Dewi Anggraini',
    approvedAt: '2026-12-05T11:00:00+07:00',
    receivedBy: 'Bagas Nugroho',
    receivedAt: '2026-12-05T13:20:00+07:00',
  },
];

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

function customer(
  id: string,
  name: string,
  phone: string,
  email: string,
  branchCode: string,
  memberId: string,
  tier: MembershipTier,
  walletBalance: number,
  points: number,
  visits: number,
  lastVisit: string | null,
  joined: string,
  favoriteService: string,
  totalSpent: number,
  note = '',
): Customer {
  return {
    id,
    name,
    phone,
    email,
    branchCode,
    memberId,
    tier,
    walletBalance,
    points,
    visits,
    lastVisit,
    joined,
    favoriteService,
    tierSince: joined,
    totalSpent,
    note,
  };
}

const customers: Customer[] = [
  customer('c-dinda', 'Dinda Lestari', '0812-3344-5566', 'dinda.lestari@mail.com', 'KMG', 'KMG-C-0412', 'Gold member', 310_000, 1240, 14, t(TODAY, '10:12'), '2025-03-10', 'Cuci Kering Lipat', 814_800),
  customer('c-sarah', 'Sarah Wijaya', '0813-2210-8877', 'sarah.wijaya@mail.com', 'KMG', 'KMG-C-0388', 'Member', 180_000, 890, 11, t(TODAY, '09:42'), '2025-08-02', 'Cuci Kering Lipat', 492_000),
  customer('c-rizky', 'Rizky Hidayat', '0813-7788-9911', 'rizky.hidayat@mail.com', 'KMG', 'KMG-C-0561', 'Non-member', 0, 0, 3, t(TODAY, '09:05'), '2026-06-14', 'Cuci Kering Lipat', 154_000),
  customer('c-maya', 'Maya Putri', '0819-5566-7788', 'maya.putri@mail.com', 'MTG', 'MTG-C-0176', 'Gold member', 420_000, 2105, 21, t(TODAY, '09:20'), '2024-11-05', 'Dry Clean', 1_640_000, 'Prefers fragrance-free solvent.'),
  customer('c-budi', 'Budi Santoso', '0857-1122-3344', 'budi.santoso@mail.com', 'DGO', 'DGO-C-0210', 'Silver member', 85_000, 620, 9, t(TODAY, '09:36'), '2025-05-20', 'Express Wash', 410_000),
  customer('c-andi', 'Andi Pratama', '0812-9087-6543', 'andi.pratama@mail.com', 'BSD', 'BSD-C-0129', 'Basic member', 45_000, 230, 5, t(TODAY, '09:05'), '2026-01-18', 'Cuci Kering Setrika', 188_000),
  customer('c-siti', 'Siti Rahmawati', '0858-4433-2211', 'siti.rahmawati@mail.com', 'DGO', 'DGO-C-0298', 'Silver member', 150_000, 540, 8, t(TODAY, '08:47'), '2025-04-12', 'Bed Cover', 360_000),
  customer('c-dimas', 'Dimas Saputra', '0812-6677-4455', 'dimas.saputra@mail.com', 'KMG', 'KMG-C-0602', 'Non-member', 0, 0, 2, t(TODAY, '08:48'), '2026-09-01', 'Express Wash', 75_000),
  customer('c-ahmad', 'Ahmad Fauzi', '0813-4455-6677', 'ahmad.fauzi@mail.com', 'KMG', 'KMG-C-0311', 'Silver member', 95_000, 410, 7, t(TODAY, '08:31'), '2025-07-22', 'Cuci Kering Setrika', 286_000),
  customer('c-lina', 'Lina Marlina', '0812-7788-1100', 'lina.marlina@mail.com', 'KMG', 'KMG-C-0590', 'Non-member', 0, 0, 1, t(TODAY, '08:12'), '2026-12-16', 'Setrika Saja', 17_500),
  customer('c-ratna', 'Ratna Sari', '0811-2233-4455', 'ratna.sari@mail.com', 'KMG', 'KMG-C-0219', 'Gold member', 240_000, 980, 10, t(TODAY, '08:04'), '2025-02-11', 'Cuci Kering Lipat', 702_000),
  customer('c-hendra', 'Hendra Gunawan', '0815-6677-8899', 'hendra.gunawan@mail.com', 'KMG', 'KMG-C-0477', 'Non-member', 0, 0, 4, t(TODAY, '07:55'), '2026-03-30', 'Express Wash', 148_000),
  customer('c-dewi', 'Dewi Lestari', '0816-3344-7788', 'dewi.lestari@mail.com', 'KMG', 'KMG-C-0188', 'Gold member', 275_000, 1320, 9, t(TODAY, '07:48'), '2024-10-02', 'Dry Clean', 1_180_000),
  customer('c-agus', 'Agus Salim', '0817-8899-1122', 'agus.salim@mail.com', 'KMG', 'KMG-C-0502', 'Member', 60_000, 310, 6, t(TODAY, '07:40'), '2026-02-14', 'Cuci Kering Lipat', 222_000),
  customer('c-nia', 'Nia Ramadhani', '0818-1234-9876', 'nia.ramadhani@mail.com', 'KMG', 'KMG-C-0419', 'Member', 120_000, 450, 7, t(TODAY, '07:32'), '2025-09-09', 'Cuci Kering Setrika', 268_000),
  customer('c-fajar', 'Fajar Nugroho', '0812-5566-3344', 'fajar.nugroho@mail.com', 'KMG', 'KMG-C-0330', 'Basic member', 30_000, 190, 4, t(TODAY, '07:25'), '2026-04-21', 'Bed Cover', 210_000),
  customer('c-putri', 'Putri Handayani', '0813-9988-7766', 'putri.handayani@mail.com', 'KMG', 'KMG-C-0544', 'Non-member', 0, 0, 2, t(TODAY, '07:18'), '2026-08-19', 'Cuci Kering Setrika', 51_000),
  customer('c-bayu', 'Bayu Aditya', '0856-1122-9080', 'bayu.aditya@mail.com', 'KMG', 'KMG-C-0265', 'Silver member', 75_000, 560, 8, t(TODAY, '07:10'), '2025-06-03', 'Karpet & Permadani', 498_000),
  customer('c-paramita', 'Paramita Sari', '0811-7000-1201', 'paramita.sari@mail.com', 'SPD', 'SPD-C-0101', 'Member', 90_000, 320, 6, t(TODAY, '09:24'), '2025-10-14', 'Cuci Kering Lipat', 245_000),
  customer('c-reza', 'Reza Aditya', '0812-7000-1202', 'reza.aditya@mail.com', 'SPD', 'SPD-C-0233', 'Silver member', 140_000, 480, 8, t(TODAY, '08:40'), '2025-04-28', 'Cuci Kering Setrika', 365_000),
  customer('c-tania', 'Tania Putri', '0813-7100-1301', 'tania.putri@mail.com', 'PDI', 'PDI-C-0088', 'Gold member', 260_000, 1100, 12, t(TODAY, '09:15'), '2024-12-03', 'Dry Clean', 980_000),
  customer('c-hasan', 'Hasan Basri', '0814-7100-1302', 'hasan.basri@mail.com', 'PDI', 'PDI-C-0212', 'Non-member', 0, 0, 2, t(TODAY, '08:33'), '2026-08-11', 'Express Wash', 80_000),
  customer('c-wulan', 'Wulan Safitri', '0815-7200-1401', 'wulan.safitri@mail.com', 'BTR', 'BTR-C-0154', 'Member', 70_000, 280, 5, t(TODAY, '09:02'), '2026-01-22', 'Cuci Kering Lipat', 190_000),
  customer('c-yoga', 'Yoga Pratama', '0816-7200-1402', 'yoga.pratama@mail.com', 'BTR', 'BTR-C-0240', 'Silver member', 110_000, 410, 7, t(TODAY, '08:27'), '2025-06-19', 'Bed Cover', 310_000),
  customer('c-selvi', 'Selvi Anggraini', '0817-7300-1501', 'selvi.anggraini@mail.com', 'KGD', 'KGD-C-0092', 'Silver member', 125_000, 500, 8, t(TODAY, '09:08'), '2025-03-30', 'Cuci Kering Setrika', 330_000),
  customer('c-rizal', 'Rizal Firmansyah', '0818-7300-1502', 'rizal.firmansyah@mail.com', 'KGD', 'KGD-C-0207', 'Non-member', 0, 0, 1, t(TODAY, '08:22'), '2026-12-16', 'Cuci Kering Lipat', 45_000),
];

/* ------------------------------------------------------------------ */
/* Synthetic customer base                                             */
/* ------------------------------------------------------------------ */

const CUSTOMER_TARGETS: { code: string; total: number; members: number }[] = [
  { code: 'KMG', total: 1180, members: 382 },
  { code: 'DGO', total: 760, members: 246 },
  { code: 'MTG', total: 640, members: 207 },
  { code: 'SPD', total: 560, members: 181 },
  { code: 'PDI', total: 520, members: 168 },
  { code: 'BSD', total: 560, members: 181 },
  { code: 'BTR', total: 520, members: 168 },
  { code: 'KGD', total: 500, members: 161 },
];
const TARGET_WALLET_FLOAT = 58_400_000;
const SYNTHETIC_FIRST_NAMES = [
  'Adi', 'Ayu', 'Bagas', 'Bella', 'Candra', 'Citra', 'Danu', 'Dewi', 'Eka', 'Fajar',
  'Farah', 'Gilang', 'Hana', 'Indra', 'Intan', 'Joko', 'Kartika', 'Laras', 'Lukman', 'Maya',
  'Nadia', 'Nanda', 'Oki', 'Putra', 'Rani', 'Reza', 'Rina', 'Sari', 'Satria', 'Tania',
  'Taufik', 'Vina', 'Wahyu', 'Wulan', 'Yoga', 'Yuni', 'Zaki', 'Zahra',
];
const SYNTHETIC_LAST_NAMES = [
  'Pratama', 'Wijaya', 'Santoso', 'Lestari', 'Nugroho', 'Saputra', 'Hidayat', 'Kusuma', 'Permata', 'Siregar',
  'Halim', 'Setiawan', 'Anggraini', 'Firmansyah', 'Maharani', 'Suryana', 'Wibowo', 'Rahayu', 'Gunawan', 'Utami',
  'Hakim', 'Purnama', 'Safitri', 'Ramadhan', 'Handoko', 'Wulandari', 'Prasetyo', 'Azzahra', 'Maulana', 'Kurniawan',
];
const SYNTHETIC_FAVORITES = [
  'Cuci Kering Lipat', 'Cuci Kering Setrika', 'Setrika Saja', 'Dry Clean', 'Express Wash', 'Bed Cover', 'Gorden', 'Karpet & Permadani',
];

const FALLBACK_TIER: MembershipTier = 'Member';

/** Fill every branch up to its real customer count so lists, pills and pagination stay consistent. */
function generateSyntheticCustomers(base: Customer[]): Customer[] {
  const existingMembers = new Map<string, number>();
  for (const item of base) {
    if (item.tier !== 'Non-member') existingMembers.set(item.branchCode, (existingMembers.get(item.branchCode) ?? 0) + 1);
  }
  const synthMembersByBranch = CUSTOMER_TARGETS.map((target) => Math.max(0, target.members - (existingMembers.get(target.code) ?? 0)));
  const totalSynthMembers = synthMembersByBranch.reduce((sum, value) => sum + value, 0);

  const budget = TARGET_WALLET_FLOAT - base.reduce((sum, item) => sum + item.walletBalance, 0);
  const weights = Array.from({ length: totalSynthMembers }, (_, index) => ((index * 37 + 11) % 100) + 25);
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const wallets = weights.map((weight) => Math.floor((budget * weight) / weightSum / 1000) * 1000);
  let leftoverThousands = Math.round((budget - wallets.reduce((sum, value) => sum + value, 0)) / 1000);
  for (let index = 0; leftoverThousands > 0 && index < wallets.length; index += 1, leftoverThousands -= 1) wallets[index] += 1000;

  const usedPhones = new Set(base.map((item) => item.phone.replace(/\D/g, '')));
  const result: Customer[] = [];
  let memberCursor = 0;
  let globalCursor = 0;

  CUSTOMER_TARGETS.forEach((target, branchIndex) => {
    const branchBase = base.filter((item) => item.branchCode === target.code).length;
    const synthTotal = Math.max(0, target.total - branchBase);
    const synthMembers = synthMembersByBranch[branchIndex];
    for (let local = 0; local < synthTotal; local += 1) {
      const i = globalCursor;
      globalCursor += 1;
      const isMember = local < synthMembers;
      const memberIndex = isMember ? memberCursor : -1;
      if (isMember) memberCursor += 1;

      const first = SYNTHETIC_FIRST_NAMES[(i * 5 + branchIndex) % SYNTHETIC_FIRST_NAMES.length];
      const last = SYNTHETIC_LAST_NAMES[(i * 11 + branchIndex * 3) % SYNTHETIC_LAST_NAMES.length];
      const name = `${first} ${last}`;

      let phone = `0812-8${String(100 + (i % 900)).padStart(3, '0')}-${String(1000 + ((i * 3571) % 9000)).padStart(4, '0')}`;
      while (usedPhones.has(phone.replace(/\D/g, ''))) {
        const tail = Number(phone.slice(-4)) + 1;
        phone = `${phone.slice(0, -4)}${String(tail % 10000).padStart(4, '0')}`;
      }
      usedPhones.add(phone.replace(/\D/g, ''));

      let tier: MembershipTier = 'Non-member';
      let walletBalance = 0;
      let points = 0;
      let visits = (i * 3) % 5;
      if (isMember) {
        if (memberIndex % 13 === 0) tier = 'Gold member';
        else if (memberIndex % 5 === 0) tier = 'Silver member';
        else if (memberIndex % 4 === 0) tier = 'Basic member';
        else tier = FALLBACK_TIER;
        walletBalance = wallets[memberIndex] ?? 0;
        points = Math.round(walletBalance / 250) + 40;
        visits = 6 + (memberIndex < 634 ? 1 : 0);
      }

      const joinYear = 2024 + (i % 3);
      const joined = `${joinYear}-${String(1 + ((i * 5) % 12)).padStart(2, '0')}-${String(1 + ((i * 7) % 28)).padStart(2, '0')}`;
      const daysAgo = 1 + ((i * 3) % 27);
      const lastTime = `${String(8 + ((i * 3) % 9)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`;
      const lastVisit = at(addDays(TODAY, -daysAgo).slice(0, 10), lastTime);
      const favoriteService = SYNTHETIC_FAVORITES[(i + branchIndex) % SYNTHETIC_FAVORITES.length];

      result.push({
        id: `c-demo-${String(i + 1).padStart(4, '0')}`,
        name,
        phone,
        email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}${i + 1}@mail.com`,
        branchCode: target.code,
        memberId: `${target.code}-C-${String(1000 + i).padStart(4, '0')}`,
        tier,
        walletBalance,
        points,
        visits,
        lastVisit,
        joined,
        favoriteService,
        tierSince: joined,
        totalSpent: visits * (32_000 + ((i * 137) % 22) * 1000),
        note: isMember && memberIndex % 19 === 0 ? 'Prefers hypoallergenic detergent.' : '',
      });
    }
  });

  return result;
}

customers.push(...generateSyntheticCustomers(customers));

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const serviceById = new Map(services.map((service) => [service.id, service]));
const customerById = new Map(customers.map((item) => [item.id, item]));

interface OrderSeed {
  id: string;
  customerId: string | null;
  customerName?: string;
  branchCode: string;
  createdAt: string;
  items: { serviceId: string; qty: number }[];
  paymentMethod: Order['paymentMethod'];
  paymentStatus?: Order['paymentStatus'];
  stage: ProductionStage;
  completedAt?: string | null;
  note?: string;
  cashReceived?: number | null;
  paidAt?: string | null;
  createdBy?: string;
  shiftId?: string;
}

const TERMINAL = 'POS · Kemang 02';
const CASHIER = 'Siti Aminah';
const SHIFT = 'SFT-024';

const orderSeeds: OrderSeed[] = [
  // Kemang · today
  { id: 'ORD-2493', customerId: 'c-dinda', branchCode: 'KMG', createdAt: t(TODAY, '10:12'), paidAt: t(TODAY, '10:14'), items: [{ serviceId: 'svc-001', qty: 4.6 }, { serviceId: 'svc-006', qty: 1 }], paymentMethod: 'Cash', stage: 'Received', note: 'Separate whites, no softener. Fold sleeves inside.', cashReceived: 70_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2487', customerId: 'c-sarah', branchCode: 'KMG', createdAt: t(TODAY, '09:42'), items: [{ serviceId: 'svc-001', qty: 5.2 }], paymentMethod: 'QRIS', stage: 'Washing', createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2483', customerId: 'c-rizky', branchCode: 'KMG', createdAt: t(TODAY, '09:05'), items: [{ serviceId: 'svc-001', qty: 8.2 }], paymentMethod: 'QRIS', stage: 'Drying', createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2481', customerId: 'c-dimas', branchCode: 'KMG', createdAt: t(TODAY, '08:48'), paidAt: t(TODAY, '08:50'), items: [{ serviceId: 'svc-005', qty: 2.5 }], paymentMethod: 'Cash', stage: 'Received', cashReceived: 50_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2472', customerId: 'c-ahmad', branchCode: 'KMG', createdAt: t(TODAY, '08:31'), items: [{ serviceId: 'svc-002', qty: 4 }], paymentMethod: 'Cash', stage: 'Ironing', cashReceived: 50_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2469', customerId: 'c-lina', branchCode: 'KMG', createdAt: t(TODAY, '08:12'), items: [{ serviceId: 'svc-003', qty: 3.5 }], paymentMethod: 'Cash', stage: 'Ready for pickup', cashReceived: 20_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2465', customerId: 'c-ratna', branchCode: 'KMG', createdAt: t(TODAY, '08:04'), items: [{ serviceId: 'svc-001', qty: 6 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2461', customerId: 'c-hendra', branchCode: 'KMG', createdAt: t(TODAY, '07:55'), items: [{ serviceId: 'svc-005', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2458', customerId: 'c-dewi', branchCode: 'KMG', createdAt: t(TODAY, '07:48'), items: [{ serviceId: 'svc-004', qty: 3 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2455', customerId: 'c-agus', branchCode: 'KMG', createdAt: t(TODAY, '07:40'), items: [{ serviceId: 'svc-001', qty: 3.2 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2452', customerId: 'c-nia', branchCode: 'KMG', createdAt: t(TODAY, '07:32'), items: [{ serviceId: 'svc-002', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 30_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2449', customerId: 'c-fajar', branchCode: 'KMG', createdAt: t(TODAY, '07:25'), items: [{ serviceId: 'svc-006', qty: 2 }], paymentMethod: 'Cash', stage: 'Ready for pickup', cashReceived: 100_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2446', customerId: 'c-putri', branchCode: 'KMG', createdAt: t(TODAY, '07:18'), items: [{ serviceId: 'svc-002', qty: 2 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 20_000, createdBy: CASHIER, shiftId: SHIFT },
  { id: 'ORD-2440', customerId: 'c-bayu', branchCode: 'KMG', createdAt: t(TODAY, '07:10'), items: [{ serviceId: 'svc-007', qty: 2 }, { serviceId: 'svc-006', qty: 2 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 150_000, createdBy: CASHIER, shiftId: SHIFT },

  // Kemang · completed on earlier days (POS date filter & completed customers report)
  { id: 'ORD-2438', customerId: 'c-dinda', branchCode: 'KMG', createdAt: at(d15, '09:12'), paidAt: at(d15, '09:14'), items: [{ serviceId: 'svc-001', qty: 5 }, { serviceId: 'svc-006', qty: 1 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER },
  { id: 'ORD-2436', customerId: 'c-ahmad', branchCode: 'KMG', createdAt: at(d15, '08:40'), paidAt: at(d15, '08:42'), items: [{ serviceId: 'svc-002', qty: 4 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2434', customerId: 'c-lina', branchCode: 'KMG', createdAt: at(d15, '08:18'), paidAt: at(d15, '08:20'), items: [{ serviceId: 'svc-003', qty: 3.5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 20_000, createdBy: CASHIER },
  { id: 'ORD-2431', customerId: 'c-hendra', branchCode: 'KMG', createdAt: at(d15, '07:52'), paidAt: at(d15, '07:54'), items: [{ serviceId: 'svc-005', qty: 2.5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2429', customerId: 'c-dewi', branchCode: 'KMG', createdAt: at(d15, '07:30'), paidAt: at(d15, '07:32'), items: [{ serviceId: 'svc-004', qty: 2 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER },
  { id: 'ORD-2425', customerId: 'c-sarah', branchCode: 'KMG', createdAt: at(d14, '09:05'), paidAt: at(d14, '09:07'), items: [{ serviceId: 'svc-001', qty: 6 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2422', customerId: 'c-putri', branchCode: 'KMG', createdAt: at(d14, '08:35'), paidAt: at(d14, '08:37'), items: [{ serviceId: 'svc-002', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2420', customerId: 'c-fajar', branchCode: 'KMG', createdAt: at(d14, '08:10'), paidAt: at(d14, '08:12'), items: [{ serviceId: 'svc-006', qty: 2 }], paymentMethod: 'Debit / Transfer', stage: 'Completed', createdBy: CASHIER },
  { id: 'ORD-2417', customerId: 'c-bayu', branchCode: 'KMG', createdAt: at(d14, '07:44'), paidAt: at(d14, '07:46'), items: [{ serviceId: 'svc-007', qty: 2 }, { serviceId: 'svc-006', qty: 1 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 100_000, createdBy: CASHIER },
  { id: 'ORD-2414', customerId: 'c-nia', branchCode: 'KMG', createdAt: at(d13, '09:20'), paidAt: at(d13, '09:22'), items: [{ serviceId: 'svc-001', qty: 4.5 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER },
  { id: 'ORD-2412', customerId: 'c-ratna', branchCode: 'KMG', createdAt: at(d13, '08:52'), paidAt: at(d13, '08:54'), items: [{ serviceId: 'svc-004', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 100_000, createdBy: CASHIER },
  { id: 'ORD-2409', customerId: 'c-dimas', branchCode: 'KMG', createdAt: at(d13, '08:14'), paidAt: at(d13, '08:16'), items: [{ serviceId: 'svc-002', qty: 5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2407', customerId: 'c-agus', branchCode: 'KMG', createdAt: at(d13, '07:38'), paidAt: at(d13, '07:40'), items: [{ serviceId: 'svc-008', qty: 3 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER },
  { id: 'ORD-2405', customerId: 'c-dinda', branchCode: 'KMG', createdAt: at(d12, '09:02'), paidAt: at(d12, '09:04'), items: [{ serviceId: 'svc-001', qty: 3.5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: CASHIER },
  { id: 'ORD-2403', customerId: 'c-lina', branchCode: 'KMG', createdAt: at(d12, '08:26'), paidAt: at(d12, '08:28'), items: [{ serviceId: 'svc-003', qty: 4 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 20_000, createdBy: CASHIER },
  { id: 'ORD-2401', customerId: 'c-hendra', branchCode: 'KMG', createdAt: at(d12, '07:50'), paidAt: at(d12, '07:52'), items: [{ serviceId: 'svc-005', qty: 5 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: CASHIER },

  // Network · other branches
  { id: 'ORD-2486', customerId: 'c-budi', branchCode: 'DGO', createdAt: t(TODAY, '09:36'), items: [{ serviceId: 'svc-005', qty: 3 }], paymentMethod: 'Cash', stage: 'Drying', cashReceived: 50_000, createdBy: 'Melati Kusuma' },
  { id: 'ORD-2485', customerId: 'c-maya', branchCode: 'MTG', createdAt: t(TODAY, '09:20'), items: [{ serviceId: 'svc-004', qty: 4 }], paymentMethod: 'QRIS', stage: 'Ironing', createdBy: 'Yusuf Maulana' },
  { id: 'ORD-2484', customerId: 'c-andi', branchCode: 'BSD', createdAt: t(TODAY, '09:05'), items: [{ serviceId: 'svc-002', qty: 4.5 }], paymentMethod: 'Debit / Transfer', stage: 'Ready for pickup', createdBy: 'Lestari Wulandari' },
  { id: 'ORD-2482', customerId: 'c-siti', branchCode: 'DGO', createdAt: t(TODAY, '08:47'), items: [{ serviceId: 'svc-006', qty: 2 }], paymentMethod: 'Cash', stage: 'Packing', cashReceived: 60_000, createdBy: 'Melati Kusuma' },
  { id: 'ORD-2476', customerId: 'c-maya', branchCode: 'MTG', createdAt: t(TODAY, '08:20'), items: [{ serviceId: 'svc-002', qty: 3 }], paymentMethod: 'QRIS', stage: 'Sorting', createdBy: 'Yusuf Maulana' },
  { id: 'ORD-2474', customerId: 'c-budi', branchCode: 'DGO', createdAt: t(TODAY, '08:02'), items: [{ serviceId: 'svc-001', qty: 4 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Melati Kusuma' },
  { id: 'ORD-2470', customerId: 'c-andi', branchCode: 'BSD', createdAt: t(TODAY, '07:45'), items: [{ serviceId: 'svc-005', qty: 2.5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 40_000, createdBy: 'Lestari Wulandari' },
  { id: 'ORD-2466', customerId: 'c-siti', branchCode: 'DGO', createdAt: t(TODAY, '07:36'), items: [{ serviceId: 'svc-002', qty: 2.5 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: 'Melati Kusuma' },
  { id: 'ORD-2462', customerId: 'c-maya', branchCode: 'MTG', createdAt: t(TODAY, '07:22'), items: [{ serviceId: 'svc-006', qty: 1 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Yusuf Maulana' },
  { id: 'ORD-2459', customerId: 'c-andi', branchCode: 'BSD', createdAt: t(TODAY, '07:15'), items: [{ serviceId: 'svc-006', qty: 1 }], paymentMethod: 'Debit / Transfer', stage: 'Completed', createdBy: 'Lestari Wulandari' },

  // Network · Senopati, Pondok Indah, Bintaro, Kelapa Gading
  { id: 'ORD-2478', customerId: 'c-paramita', branchCode: 'SPD', createdAt: t(TODAY, '09:24'), items: [{ serviceId: 'svc-001', qty: 4.5 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: 'Bagas Nugroho' },
  { id: 'ORD-2473', customerId: 'c-reza', branchCode: 'SPD', createdAt: t(TODAY, '08:40'), items: [{ serviceId: 'svc-002', qty: 3.5 }], paymentMethod: 'Cash', stage: 'Packing', cashReceived: 50_000, createdBy: 'Bagas Nugroho' },
  { id: 'ORD-2468', customerId: 'c-paramita', branchCode: 'SPD', createdAt: t(TODAY, '08:06'), items: [{ serviceId: 'svc-006', qty: 1 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Bagas Nugroho' },
  { id: 'ORD-2471', customerId: 'c-tania', branchCode: 'PDI', createdAt: t(TODAY, '09:15'), items: [{ serviceId: 'svc-004', qty: 3 }], paymentMethod: 'QRIS', stage: 'Completed', createdBy: 'Citra Maharani' },
  { id: 'ORD-2464', customerId: 'c-hasan', branchCode: 'PDI', createdAt: t(TODAY, '08:33'), items: [{ serviceId: 'svc-005', qty: 2.5 }], paymentMethod: 'Cash', stage: 'Washing', cashReceived: 50_000, createdBy: 'Citra Maharani' },
  { id: 'ORD-2460', customerId: 'c-tania', branchCode: 'PDI', createdAt: t(TODAY, '07:58'), items: [{ serviceId: 'svc-001', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Citra Maharani' },
  { id: 'ORD-2467', customerId: 'c-wulan', branchCode: 'BTR', createdAt: t(TODAY, '09:02'), items: [{ serviceId: 'svc-001', qty: 5 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Hendra Wijaya' },
  { id: 'ORD-2457', customerId: 'c-yoga', branchCode: 'BTR', createdAt: t(TODAY, '08:27'), items: [{ serviceId: 'svc-006', qty: 2 }], paymentMethod: 'QRIS', stage: 'Ironing', createdBy: 'Hendra Wijaya' },
  { id: 'ORD-2453', customerId: 'c-wulan', branchCode: 'BTR', createdAt: t(TODAY, '07:44'), items: [{ serviceId: 'svc-003', qty: 3 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 20_000, createdBy: 'Hendra Wijaya' },
  { id: 'ORD-2463', customerId: 'c-selvi', branchCode: 'KGD', createdAt: t(TODAY, '09:08'), items: [{ serviceId: 'svc-002', qty: 4 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Maya Sari' },
  { id: 'ORD-2456', customerId: 'c-rizal', branchCode: 'KGD', createdAt: t(TODAY, '08:22'), items: [{ serviceId: 'svc-001', qty: 3 }], paymentMethod: 'QRIS', stage: 'Drying', createdBy: 'Maya Sari' },
  { id: 'ORD-2454', customerId: 'c-selvi', branchCode: 'KGD', createdAt: t(TODAY, '07:36'), items: [{ serviceId: 'svc-004', qty: 1 }], paymentMethod: 'Cash', stage: 'Completed', cashReceived: 50_000, createdBy: 'Maya Sari' },
];

function buildOrder(seed: OrderSeed): Order {
  const customer = seed.customerId ? customerById.get(seed.customerId) : undefined;
  const tier: MembershipTier = customer?.tier ?? 'Non-member';
  const items: OrderItem[] = seed.items.map((line) => {
    const service = serviceById.get(line.serviceId);
    if (!service) throw new Error(`Unknown service ${line.serviceId}`);
    return priceLine(service, line.qty, seed.branchCode);
  });
  const totals = computeTotals(items, tier);
  const estimate = estimateReady(
    seed.items.map((line) => serviceById.get(line.serviceId)!),
    seed.createdAt,
  );
  const paid = (seed.paymentStatus ?? 'Paid') === 'Paid';
  const paidAt = paid ? (seed.paidAt ?? seed.createdAt) : null;
  const cash = seed.paymentMethod === 'Cash' && paid ? (seed.cashReceived ?? totals.total) : null;
  return {
    id: seed.id,
    customerId: seed.customerId,
    customerName: seed.customerName ?? customer?.name ?? 'Walk-in customer',
    customerTier: tier,
    customerPhone: customer?.phone ?? '—',
    branchCode: seed.branchCode,
    createdAt: seed.createdAt,
    createdBy: seed.createdBy ?? 'Siti Aminah',
    items,
    note: seed.note ?? '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    total: totals.total,
    paymentMethod: seed.paymentMethod,
    paymentStatus: paid ? 'Paid' : 'Unpaid',
    stage: seed.stage,
    completedAt: seed.stage === 'Completed' ? (seed.completedAt ?? addMinutes(seed.paidAt ?? seed.createdAt, 100)) : null,
    readyAt: estimate?.readyAt ?? addDays(seed.createdAt, 2),
    paidAt,
    cashReceived: cash,
    change: cash !== null ? Math.max(0, cash - totals.total) : null,
    cashier: seed.createdBy ?? 'Siti Aminah',
    terminal: seed.branchCode === 'KMG' ? TERMINAL : `POS · ${seed.branchCode} 01`,
    shiftId: seed.shiftId ?? 'SFT-023',
    cashback: paid ? totals.cashback : 0,
  };
}

const orders: Order[] = orderSeeds.map(buildOrder).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

/* ------------------------------------------------------------------ */
/* Employees                                                           */
/* ------------------------------------------------------------------ */

const extraNames: Record<string, string[]> = {
  KMG: ['Dedi Supriadi', 'Wulan Sari', 'Rizki Ramadhan', 'Taufik Hidayat', 'Nur Aini', 'Fikri Maulana', 'Intan Permatasari', 'Dian Permata', 'Arif Setiawan'],
  DGO: ['Asep Sunandar', 'Neneng Hasanah', 'Dadan Ramdan', 'Rina Marlina', 'Iwan Setiawan', 'Yuni Kartika', 'Eko Prasetyo', 'Lilis Suryani', 'Wahyu Hidayat'],
  MTG: ['Fahmi Idris', 'Ayu Lestari', 'Rangga Putra', 'Sari Wulandari', 'Doni Saputra', 'Mega Puspita', 'Ilham Akbar', 'Tika Maharani'],
  SPD: ['Galih Pratama', 'Sinta Dewi', 'Reza Pahlevi', 'Mira Anggraini', 'Yoga Prasetya', 'Vina Oktavia', 'Hafiz Alfarizi', 'Novi Andriani'],
  PDI: ['Bambang Sutrisno', 'Ratih Kusuma', 'Darma Wijaya', 'Lia Kurniasih', 'Rendi Saputra', 'Fitri Handayani', 'Agung Nugroho'],
  BSD: ['Slamet Riyadi', 'Dewi Anggraini', 'Iqbal Maulana', 'Tari Wulandari', 'Rudi Hartono', 'Siti Nurhaliza', 'Bayu Permana', 'Anisa Rahma'],
  BTR: ['Joko Susilo', 'Rini Astuti', 'Dimas Prasetyo', 'Nurul Hidayah', 'Anton Wijaya', 'Eka Saputri', 'Yudi Firmansyah'],
  KGD: ['Hadi Gunawan', 'Tika Puspitasari', 'Ronald Simanjuntak', 'Maya Anggraeni', 'Dwi Cahyo', 'Siska Amelia'],
};

const operatorRoles = ['Laundry Operator', 'Laundry Operator', 'Pressing & Ironing', 'Cashier', 'Laundry Operator', 'Dry Clean Specialist', 'Laundry Operator', 'Cashier', 'Pressing & Ironing', 'Laundry Operator', 'Laundry Operator'];

function buildEmployees(): Employee[] {
  const result: Employee[] = [];
  const lateByBranch: Record<string, number> = { KMG: 2, DGO: 5, BSD: 3, KGD: 2 };
  const leaveByBranch: Record<string, number> = { PDI: 0, BTR: 3 };

  for (const branch of branches) {
    const extras = extraNames[branch.code] ?? [];
    const count = branch.staffCount;
    for (let index = 0; index < count; index += 1) {
      let name: string;
      let role: string;
      let id: string;
      let status: Employee['todayStatus'];
      let clockIn: string | null;

      if (index === 0) {
        name = branch.manager;
        role = 'Branch Manager';
        id = `${branch.code}-001`;
      } else if (branch.code === 'KMG' && index === 1) {
        name = 'Siti Aminah';
        role = 'Senior Cashier';
        id = 'KMG-009';
      } else if (branch.code === 'KMG' && index === 2) {
        name = 'Andi Kurniawan';
        role = 'Laundry Operator';
        id = 'KMG-014';
      } else {
        name = extras[index - 1] ?? `${branch.code} Staff ${index + 1}`;
        role = operatorRoles[(index - 1) % operatorRoles.length];
        const sequence = branch.code === 'KMG' && index > 2 ? index + 12 : index + 1;
        id = `${branch.code}-${String(sequence).padStart(3, '0')}`;
      }

      if (index === 0 && branch.code === 'KMG') role = 'Branch Manager';

      if (leaveByBranch[branch.code] === index) {
        status = 'On leave';
        clockIn = null;
      } else if (lateByBranch[branch.code] === index) {
        status = 'Late';
        clockIn = `08:${String(10 + (index % 6)).padStart(2, '0')}`;
      } else {
        status = 'Present';
        const minutes = 48 + ((index * 7 + branch.code.charCodeAt(0)) % 12);
        clockIn = `${String(7 + Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      }

      const email = `${name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@atasilaundry.id`;
      const joinYear = 2021 + (index % 5);
      const joinMonth = 1 + (index % 12);
      result.push({
        id,
        name,
        email,
        phone: `+62 812-${String(3000 + index * 37 + branch.code.charCodeAt(0) * 11).padStart(4, '0')}-${String(1000 + (index * 131 + branch.code.charCodeAt(1) * 53) % 8999).padStart(4, '0')}`,
        branchCode: branch.code,
        role,
        shift: 'Morning · 08:00–16:00',
        joined: `${joinYear}-${String(joinMonth).padStart(2, '0')}-${String(1 + (index % 27)).padStart(2, '0')}`,
        todayStatus: status,
        clockIn,
      });
    }
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Settings, payroll, shift                                            */
/* ------------------------------------------------------------------ */

const settings: OwnerSettings = {
  businessName: 'Atasi Laundry',
  ownerName: 'Dewi Anggraini',
  ownerEmail: 'dewi.anggraini@atasilaundry.id',
  ownerPhone: '+62 811-9000-241',
  address: 'Jl. Kemang Raya No. 12, Jakarta Selatan 12730',
  timezone: 'Asia/Jakarta (WIB)',
  currency: 'IDR — Indonesian Rupiah',
  dailySummary: true,
  lowStockAlert: true,
  newTransferRequest: true,
  payrollReminder: true,
  whatsapp: { orderReceived: true, orderReady: true, paymentReceipt: true, pickupReminder: false },
  inventory: { lowStockOwner: true, lowStockManager: true, transferApproval: true, blockNegativeStock: true },
  roles: defaultRoles(),
};

const payroll: PayrollState = {
  status: 'Scheduled',
  scheduledFor: '2026-12-28',
  totalJt: 24.6,
  baseJt: 19.8,
  allowancesJt: 2.6,
  overtimeJt: 2.2,
  overtimeHours: 184,
  employees: 72,
  processedAt: null,
};

const shift: ShiftRecord = {
  shiftId: 'SFT-024',
  cashier: 'Siti Aminah',
  branchCode: 'KMG',
  terminal: 'Terminal 02',
  label: 'Morning shift',
  openedAt: t(TODAY, '08:00'),
  endsAt: t(TODAY, '16:00'),
  openingFloat: OPENING_FLOAT,
  cashDrop: CASH_DROP,
  cashDropTime: t(TODAY, '09:30'),
  dropRef: 'CD-024',
  status: 'Open',
  countedCash: null,
  closedAt: null,
};

function stockRec(
  id: string,
  branchCode: string,
  materialName: string,
  qty: number,
  unit: string,
  date: string,
  note = '',
): BranchStockRecord {
  const catalogItem = materials.find((item) => item.name === materialName && item.unit === unit);
  return {
    id,
    branchCode,
    materialName,
    qty,
    unit,
    price: catalogItem?.costPerUnit ?? 0,
    date,
    note,
    recordedBy: 'Dewi Anggraini',
    createdAt: at(date, '10:00'),
  };
}

/** Seeded branch stock ledger: what each outlet received, typed by the owner. */
const stockRecords: BranchStockRecord[] = [
  stockRec('STK-0001', 'KMG', 'Detergen Powder', 30, 'kg', '2026-12-01', 'Stok awal bulan'),
  stockRec('STK-0002', 'KMG', 'Pewangi & Softener', 20, 'L', '2026-12-01', 'Stok awal bulan'),
  stockRec('STK-0003', 'DGO', 'Detergen Powder', 25, 'kg', '2026-12-02', 'Restok mingguan'),
  stockRec('STK-0004', 'KMG', 'Plastik Packing', 10, 'roll', '2026-12-03', ''),
  stockRec('STK-0005', 'MTG', 'Plastik Packing', 12, 'roll', '2026-12-03', 'Kemasan satuan'),
  stockRec('STK-0006', 'BSD', 'Dry Clean Solvent', 8, 'L', '2026-12-04', ''),
  stockRec('STK-0007', 'KGD', 'Hanger', 150, 'pcs', '2026-12-04', 'Untuk setrika'),
  stockRec('STK-0008', 'KMG', 'Pemutih (Bleach)', 15, 'L', '2026-12-05', ''),
  stockRec('STK-0009', 'SPD', 'Detergen Powder', 20, 'kg', '2026-12-06', ''),
  stockRec('STK-0010', 'BTR', 'Pewangi & Softener', 12, 'L', '2026-12-07', ''),
  stockRec('STK-0011', 'PDI', 'Plastik Packing', 8, 'roll', '2026-12-08', ''),
  stockRec('STK-0012', 'DGO', 'Pewangi & Softener', 15, 'L', '2026-12-09', ''),
  stockRec('STK-0013', 'MTG', 'Detergen Powder', 18, 'kg', '2026-12-10', ''),
  stockRec('STK-0014', 'KMG', 'Plastik Packing', 14, 'roll', '2026-12-11', 'Tambahan akhir pekan'),
  stockRec('STK-0015', 'DGO', 'Detergen Powder', 30, 'kg', '2026-12-15', 'Restok mingguan'),
  stockRec('STK-0016', 'KMG', 'Detergen Powder', 30, 'kg', '2026-12-15', 'Restok mingguan'),
  stockRec('STK-0017', 'PDI', 'Hanger', 100, 'pcs', '2026-12-15', ''),
  stockRec('STK-0018', 'KMG', 'Pewangi & Softener', 20, 'L', '2026-12-15', ''),
  stockRec('STK-0019', 'KMG', 'Detergen Powder', 25, 'kg', '2026-11-03', 'Stok awal bulan'),
  stockRec('STK-0020', 'KMG', 'Pewangi & Softener', 20, 'L', '2026-11-03', 'Stok awal bulan'),
  stockRec('STK-0021', 'DGO', 'Detergen Powder', 20, 'kg', '2026-11-05', ''),
  stockRec('STK-0022', 'MTG', 'Plastik Packing', 10, 'roll', '2026-11-06', ''),
  stockRec('STK-0023', 'BSD', 'Dry Clean Solvent', 6, 'L', '2026-11-08', ''),
  stockRec('STK-0024', 'KGD', 'Hanger', 120, 'pcs', '2026-11-10', ''),
  stockRec('STK-0025', 'SPD', 'Detergen Powder', 18, 'kg', '2026-11-12', ''),
  stockRec('STK-0026', 'BTR', 'Pewangi & Softener', 10, 'L', '2026-11-14', ''),
  stockRec('STK-0027', 'PDI', 'Plastik Packing', 6, 'roll', '2026-11-17', ''),
  stockRec('STK-0028', 'KMG', 'Detergen Powder', 30, 'kg', '2026-11-24', 'Restok akhir bulan'),
  stockRec('STK-0029', 'KMG', 'Detergen Powder', 28, 'kg', '2026-10-06', 'Stok awal bulan'),
  stockRec('STK-0030', 'DGO', 'Pewangi & Softener', 12, 'L', '2026-10-12', ''),
];

function salaryRec(
  id: string,
  branchCode: string,
  employeeName: string,
  amount: number,
  date: string,
  note = '',
): SalaryRecord {
  return {
    id,
    branchCode,
    employeeName,
    amount,
    date,
    note,
    recordedBy: 'Dewi Anggraini',
    createdAt: at(date, '10:00'),
  };
}

/** Seeded salary ledger: monthly employee salaries recorded per outlet. */
const salaryRecords: SalaryRecord[] = [
  salaryRec('SAL-0001', 'KMG', 'Rina Kartika', 5_500_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0002', 'KMG', 'Siti Aminah', 4_200_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0003', 'KMG', 'Andi Kurniawan', 3_250_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0004', 'DGO', 'Melati Kusuma', 5_000_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0005', 'MTG', 'Yusuf Maulana', 4_700_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0006', 'SPD', 'Bagas Nugroho', 4_600_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0007', 'PDI', 'Citra Maharani', 4_800_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0008', 'BSD', 'Lestari Wulandari', 4_500_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0009', 'BTR', 'Hendra Wijaya', 4_400_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0010', 'KGD', 'Maya Sari', 4_300_000, '2026-12-01', 'Gaji November 2026'),
  salaryRec('SAL-0011', 'KMG', 'Rina Kartika', 5_500_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0012', 'KMG', 'Siti Aminah', 4_200_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0013', 'KMG', 'Andi Kurniawan', 3_200_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0014', 'DGO', 'Melati Kusuma', 5_000_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0015', 'MTG', 'Yusuf Maulana', 4_700_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0016', 'SPD', 'Bagas Nugroho', 4_600_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0017', 'BSD', 'Lestari Wulandari', 4_500_000, '2026-11-01', 'Gaji Oktober 2026'),
  salaryRec('SAL-0018', 'BTR', 'Hendra Wijaya', 4_400_000, '2026-11-01', 'Gaji Oktober 2026'),
];

export function createSeedDb(): MockDb {
  return {
    branches: branches.map((item) => ({ ...item })),
    customers: customers.map((item) => ({ ...item })),
    services: services.map((item) => ({ ...item, recipe: item.recipe.map((line) => ({ ...line })), branchOverrides: { ...item.branchOverrides } })),
    categories: [...categories],
    materials: materials.map((item) => ({ ...item, stock: { ...item.stock } })),
    movements: movements.map((item) => ({ ...item })),
    transfers: transfers.map((item) => ({ ...item, items: item.items.map((line) => ({ ...line })) })),
    orders: orders.map((item) => ({ ...item, items: item.items.map((line) => ({ ...line })) })),
    employees: buildEmployees(),
    settings: structuredClone(settings),
    expenses: [],
    stockRecords: stockRecords.map((item) => ({ ...item })),
    salaryRecords: salaryRecords.map((item) => ({ ...item })),
    payroll: { ...payroll },
    shift: { ...shift },
    latestReceiptOrderId: 'ORD-2493',
    nextOrderSeq: 2494,
    nextStockSeq: 31,
    nextSalarySeq: 19,
    nextTransferSeq: 242,
    nextExpenseSeq: 1,
    nextServiceSeq: 10,
    nextMovementSeq: 100,
    nextCustomerSeq: 603,
    pins: { owner: '1812' },
  };
}

/* ------------------------------------------------------------------ */
/* Shared derived helpers used by the repository                       */
/* ------------------------------------------------------------------ */

export type ShiftSummaryCore = Omit<
  PosShiftSummary,
  'openedAt' | 'endsAt' | 'label' | 'cashier' | 'terminal' | 'branchCode' | 'dropTime' | 'dropRef'
>;

export function buildShiftSummary(db: MockDb): ShiftSummaryCore {
  const shiftOrders = db.orders.filter((order) => order.branchCode === db.shift.branchCode && order.shiftId === db.shift.shiftId);
  const paid = shiftOrders.filter((order) => order.paymentStatus === 'Paid');
  const awaiting = shiftOrders.filter((order) => order.paymentStatus === 'Unpaid');
  const collected = paid.reduce((sum, order) => sum + order.total, 0);
  const cashTickets = paid.filter((order) => order.paymentMethod === 'Cash');
  const cashSales = cashTickets.reduce((sum, order) => sum + order.total, 0);
  const qrisTickets = paid.filter((order) => order.paymentMethod === 'QRIS');
  const qrisSales = qrisTickets.reduce((sum, order) => sum + order.total, 0);
  // POS hanya menerima Tunai & QRIS; total terkumpul tetap mencakup seluruh transaksi lunas shift ini.
  const shareBase = cashSales + qrisSales > 0 ? cashSales + qrisSales : collected;
  const share = (amount: number) => (shareBase > 0 ? Math.round((amount / shareBase) * 100) : 0);

  const cashMovements: PosShiftSummary['cashMovements'] = [
    { id: 'open', label: 'Opening float', sublabel: `Shift opened by ${db.shift.cashier}`, amount: db.shift.openingFloat, time: db.shift.openedAt },
    { id: 'drop', label: 'Cash drop to safe', sublabel: `Drop #${db.shift.dropRef} · ${db.shift.cashDropTime.slice(11, 16)} WIB · ${db.shift.cashier}`, amount: -db.shift.cashDrop, time: db.shift.cashDropTime },
    ...cashTickets
      .slice()
      .sort((a, b) => ((a.paidAt ?? '') < (b.paidAt ?? '') ? 1 : -1))
      .map((order) => ({
        id: order.id,
        label: `Cash sale · #${order.id}`,
        sublabel: `${order.customerName} · ${order.items.map((item) => item.name).join(' + ')}`,
        amount: order.total,
        time: order.paidAt ?? order.createdAt,
      })),
  ];

  return {
    shiftId: db.shift.shiftId,
    status: db.shift.status,
    countedCash: db.shift.countedCash,
    closedAt: db.shift.closedAt,
    cashMovements,
    sales: [
      { method: 'Cash', label: 'Cash', amount: cashSales, tickets: cashTickets.length, sharePct: share(cashSales), note: `${cashTickets.length} ${cashTickets.length === 1 ? 'ticket' : 'tickets'} · ${share(cashSales)}% of sales` },
      { method: 'QRIS', label: 'QRIS', amount: qrisSales, tickets: qrisTickets.length, sharePct: share(qrisSales), note: `${qrisTickets.length} ${qrisTickets.length === 1 ? 'ticket' : 'tickets'} · ${share(qrisSales)}% of sales` },
    ],
    collected,
    paidTickets: paid.length,
    awaitingTickets: awaiting.length,
    expectedCash: db.shift.openingFloat + cashSales - db.shift.cashDrop,
    openingFloat: db.shift.openingFloat,
    cashDrop: db.shift.cashDrop,
  };
}

export { TODAY as SEED_TODAY, dayOffset };
