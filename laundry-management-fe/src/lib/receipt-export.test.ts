import { describe, expect, it } from 'vitest';
import { buildReceiptHtml } from '@/lib/receipt-export';
import type { Branch, Customer, Order } from '@/types/domain';

const branch: Branch = {
  code: 'KMG',
  name: 'Atasi Kemang',
  city: 'Jakarta Selatan',
  address: 'Jl. Kemang Raya No. 12',
  phone: '+62 21 5088 1234',
  openHours: '07:00–21:00 WIB',
  manager: 'Rina Kartika',
  staffCount: 12,
  orders: 412,
  revenueJt: 16.8,
  customers: 1180,
  activeOrders: 3,
  completedOrders: 409,
  expensesJt: 0,
  payrollJt: 4.2,
  operatingJt: 5.4,
  openedAt: '2024-01-01',
  status: 'Open',
};

const order: Order = {
  id: 'ORD-2487',
  customerId: 'c-sarah',
  customerName: 'Sarah Wijaya',
  customerTier: 'Member',
  customerPhone: '0813-2210-8877',
  branchCode: 'KMG',
  createdAt: '2026-12-16T09:42:00+07:00',
  createdBy: 'Siti Aminah',
  items: [
    {
      serviceId: 'svc-001',
      name: 'Cuci Kering Lipat',
      category: 'Wash & Fold',
      qty: 5,
      unit: 'kg',
      unitPrice: 7500,
      total: 37500,
      turnaround: '2–3 days',
    },
  ],
  note: '',
  subtotal: 37500,
  discount: 0,
  total: 37500,
  paymentMethod: 'Cash',
  paymentStatus: 'Paid',
  stage: 'Washing',
  readyAt: '2026-12-18T14:00:00+07:00',
  paidAt: '2026-12-16T09:42:00+07:00',
  cashReceived: 50000,
  change: 12500,
  cashier: 'Siti Aminah',
  terminal: 'POS · Kemang 02',
  shiftId: 'SFT-024',
  cashback: 750,
};

const customer: Customer = {
  id: 'c-sarah',
  name: 'Sarah Wijaya',
  phone: '0813-2210-8877',
  email: 'sarah.wijaya@mail.com',
  branchCode: 'KMG',
  memberId: 'KMG-C-0388',
  tier: 'Member',
  walletBalance: 180000,
  points: 890,
  visits: 11,
  lastVisit: '2026-12-16T09:42:00+07:00',
  joined: '2025-08-02',
  favoriteService: 'Cuci Kering Lipat',
  tierSince: '2025-08-02',
  totalSpent: 492000,
  address: '',
  note: '',
};

describe('buildReceiptHtml', () => {
  it('builds a complete, self-contained receipt document for a paid cash order', () => {
    const html = buildReceiptHtml({ order, branch, customer });
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('Atasi Laundry');
    expect(html).toContain('Atasi Kemang');
    expect(html).toContain('#ORD-2487');
    expect(html).toContain('Sarah Wijaya');
    expect(html).toContain('KMG-C-0388');
    expect(html).toContain('Cuci Kering Lipat');
    expect(html).toContain('5,0 kg × Rp 7.500');
    expect(html).toContain('Rp 37.500');
    expect(html).toContain('Tunai diterima');
    expect(html).toContain('Rp 50.000');
    expect(html).toContain('Kembalian');
    expect(html).toContain('Rp 12.500');
    expect(html).toContain('Lunas · Tunai');
    expect(html).toContain('Terima kasih telah mempercayai Atasi Laundry!');
  });

  it('omits cash-only rows for QRIS orders', () => {
    const html = buildReceiptHtml({
      order: { ...order, paymentMethod: 'QRIS', cashReceived: null, change: null },
      branch,
      customer: null,
    });
    expect(html).not.toContain('Tunai diterima');
    expect(html).not.toContain('Kembalian');
    expect(html).toContain('QRIS');
    expect(html).toContain('Lunas');
  });

  it('escapes HTML from customer names and item names', () => {
    const html = buildReceiptHtml({
      order: {
        ...order,
        customerName: '<script>alert(1)</script>',
        items: [{ ...order.items[0], name: 'Cuci <b>Express</b>' }],
      },
      branch,
      customer: null,
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Cuci &lt;b&gt;Express&lt;/b&gt;');
  });
});

it('escapes the saved business name on the receipt', () => {
  expect(buildReceiptHtml({ order, businessName: 'A & B' })).toContain('<h1>A &amp; B</h1>');
});
