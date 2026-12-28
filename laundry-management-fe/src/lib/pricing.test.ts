import { afterEach, describe, expect, it } from 'vitest';
import { setStoredLocale } from '@/i18n/locale';
import {
  cashSuggestions,
  changeFor,
  computeTotals,
  effectivePrice,
  estimateReady,
  formatQtyValue,
  parseQty,
  priceLine,
  qtyStep,
  readyCaption,
  readyHeadline,
  roundQty,
} from '@/lib/pricing';
import type { LaundryService, OrderItem } from '@/types/domain';

const baseService: LaundryService = {
  id: 'SVC-001',
  code: 'CKL',
  name: 'Cuci Kering Lipat',
  category: 'Cuci Kering',
  price: 12000,
  unit: 'kg',
  minQty: 2.5,
  turnaround: '2 days',
  turnaroundDays: 2,
  active: true,
  description: '',
  recipe: [],
  branchOverrides: { KMG: 13500 },
};

const perPieceService: LaundryService = {
  ...baseService,
  id: 'SVC-010',
  code: 'BED',
  name: 'Bed Cover',
  category: 'Dry Clean',
  price: 35000,
  unit: 'pcs',
  minQty: 1,
  turnaround: '3 days',
  turnaroundDays: 3,
  branchOverrides: {},
};

function line(service: LaundryService, qty: number, unitPrice = service.price): OrderItem {
  return {
    serviceId: service.id,
    name: service.name,
    category: service.category,
    qty,
    unit: service.unit,
    unitPrice,
    total: Math.round(unitPrice * qty),
    turnaround: service.turnaround,
  };
}

describe('effectivePrice', () => {
  it('uses the branch override when present and falls back to the base price otherwise', () => {
    expect(effectivePrice(baseService, 'KMG')).toBe(13500);
    expect(effectivePrice(baseService, 'DGO')).toBe(12000);
  });
});

describe('roundQty and qtyStep', () => {
  it('steps kg and m² by 0.5 and pieces by 1', () => {
    expect(qtyStep('kg')).toBe(0.5);
    expect(qtyStep('m²')).toBe(0.5);
    expect(qtyStep('pcs')).toBe(1);
    expect(qtyStep('pair')).toBe(1);
  });

  it('rounds quantities to the nearest allowed step', () => {
    expect(roundQty(2.7, 'kg')).toBe(2.5);
    expect(roundQty(2.8, 'kg')).toBe(3);
    expect(roundQty(2.3, 'pcs')).toBe(2);
    expect(roundQty(1.4, 'm²')).toBe(1.5);
  });
});

describe('priceLine', () => {
  it('clamps the quantity to the service minimum and applies the branch override', () => {
    const result = priceLine(baseService, 1, 'KMG');
    expect(result.qty).toBe(2.5);
    expect(result.unitPrice).toBe(13500);
    expect(result.total).toBe(33750);
  });

  it('rounds kg quantities to half steps before pricing', () => {
    const result = priceLine(baseService, 4.6, 'KMG');
    expect(result.qty).toBe(4.5);
    expect(result.total).toBe(60750);
  });

  it('prices piece services at the base price when the branch has no override', () => {
    const result = priceLine(perPieceService, 0, 'DGO');
    expect(result.qty).toBe(1);
    expect(result.unitPrice).toBe(35000);
    expect(result.total).toBe(35000);
  });
});

describe('computeTotals', () => {
  const items = [line(baseService, 2.5, 13500), line(perPieceService, 1, 15000)];

  it('sums line totals and returns no discount or pickup fee', () => {
    const totals = computeTotals(items, 'Non-member');
    expect(totals.subtotal).toBe(48750);
    expect(totals.discount).toBe(0);
    expect(totals.pickup).toBe(0);
    expect(totals.total).toBe(48750);
    expect(totals.itemCount).toBe(2);
  });

  it('applies tier cashback only to members', () => {
    expect(computeTotals(items, 'Non-member').cashback).toBe(0);
    expect(computeTotals(items, 'Gold member').cashback).toBe(2438);
    expect(computeTotals(items, 'Member').cashback).toBe(975);
    expect(computeTotals(items, 'Basic member').cashback).toBe(488);
  });

  it('handles an empty ticket', () => {
    expect(computeTotals([], 'Gold member')).toEqual({
      subtotal: 0,
      discount: 0,
      pickup: 0,
      total: 0,
      cashback: 0,
      itemCount: 0,
    });
  });
});

describe('changeFor', () => {
  it('returns change when cash covers the total', () => {
    expect(changeFor(48750, 'Cash', 50000, 0)).toEqual({ change: 1250, sufficient: true, shortfall: 0 });
    expect(changeFor(48750, 'Cash', 48750, 0)).toEqual({ change: 0, sufficient: true, shortfall: 0 });
  });

  it('reports the shortfall when cash is not enough', () => {
    expect(changeFor(48750, 'Cash', 20000, 0)).toEqual({ change: 0, sufficient: false, shortfall: 28750 });
    expect(changeFor(48750, 'Cash', 0, 0)).toEqual({ change: 0, sufficient: false, shortfall: 48750 });
    expect(changeFor(48750, 'Cash', null, 0)).toEqual({ change: 0, sufficient: false, shortfall: 48750 });
  });

  it('checks the wallet balance for wallet payments and never gives change', () => {
    expect(changeFor(48750, 'Customer wallet', null, 60000)).toEqual({ change: 0, sufficient: true, shortfall: 0 });
    expect(changeFor(48750, 'Customer wallet', null, 10000)).toEqual({ change: 0, sufficient: false, shortfall: 38750 });
  });

  it('treats QRIS and bank transfers as exact payments', () => {
    expect(changeFor(48750, 'QRIS', null, 0)).toEqual({ change: 0, sufficient: true, shortfall: 0 });
    expect(changeFor(48750, 'Debit / Transfer', 100000, 0)).toEqual({ change: 0, sufficient: true, shortfall: 0 });
  });
});

describe('cashSuggestions', () => {
  it('offers the exact total followed by tidy notes above it', () => {
    expect(cashSuggestions(48750)).toEqual([48750, 50000, 100000]);
    expect(cashSuggestions(8000)).toEqual([8000, 10000, 50000, 100000]);
  });

  it('does not repeat the total when it already lands on a note', () => {
    expect(cashSuggestions(50000)).toEqual([50000, 100000]);
  });
});

describe('estimateReady', () => {
  const now = '2026-12-16T10:14:00+07:00';

  afterEach(() => {
    setStoredLocale('en');
  });

  it('returns null for an empty ticket', () => {
    expect(estimateReady([], now)).toBeNull();
  });

  it('uses the slowest service and promises 14:00 WIB on that day', () => {
    const estimate = estimateReady(
      [
        { turnaroundDays: 1, turnaround: '1 day' },
        { turnaroundDays: 2, turnaround: '2 days' },
      ],
      now,
    );
    expect(estimate).toEqual({
      readyAt: '2026-12-18T14:00:00+07:00',
      turnaround: '2 days',
      maxDays: 2,
      expressOnly: false,
    });
    expect(readyHeadline(estimate!)).toBe('Fri, 18 Dec 2026 · 14:00 WIB');
    expect(readyCaption(estimate!, 'Atasi Kemang')).toBe('2 days · pickup at 14:00');
  });

  it('promises express-only tickets in 6 hours', () => {
    setStoredLocale('en');
    const estimate = estimateReady([{ turnaroundDays: 0, turnaround: '6 hours' }], now);
    expect(estimate).toEqual({
      readyAt: '2026-12-16T16:14:00+07:00',
      turnaround: '6 hours',
      maxDays: 0,
      expressOnly: true,
    });
    expect(readyHeadline(estimate!)).toBe('16 Dec 2026 · 16:14 WIB');
    expect(readyCaption(estimate!, 'Atasi Kemang')).toBe('6 hours · Atasi Kemang pickup');
  });

  it('formats the express headline with Indonesian dates and times when that locale is active', () => {
    setStoredLocale('id');
    const estimate = estimateReady([{ turnaroundDays: 0, turnaround: '6 jam' }], now);
    expect(readyHeadline(estimate!)).toBe('16 Des 2026 · 16.14 WIB');
  });
});

describe('parseQty and formatQtyValue', () => {
  it('parses both comma and dot decimals and ignores stray characters', () => {
    expect(parseQty('4,6')).toBe(4.6);
    expect(parseQty('3.2 kg')).toBe(3.2);
    expect(parseQty('')).toBeNull();
    expect(parseQty('abc')).toBeNull();
  });

  it('formats quantities with Indonesian decimals', () => {
    expect(formatQtyValue(4.6, 'kg')).toBe('4,6 kg');
    expect(formatQtyValue(2, 'kg')).toBe('2 kg');
    expect(formatQtyValue(3, 'pcs')).toBe('3 pcs');
    expect(formatQtyValue(1.5, 'm²')).toBe('1,5 m²');
  });
});
