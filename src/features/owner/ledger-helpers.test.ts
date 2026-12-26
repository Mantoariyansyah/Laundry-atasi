import { describe, expect, it } from 'vitest';
import {

  buildSalarySuggestions,
  buildStockSuggestions,
  DEFAULT_STOCK_UNIT,
  filterSalaryRecords,
  filterStockRecords,
  ledgerQty,
  monthKeyOf,
  monthLabel,
  salarySuggestionsFor,
  sortSalaryRecords,
  sortStockRecords,
  STOCK_UNITS,
  stockSuggestionsFor,
  summarizeBranchMonth,
  summarizeSalary,
  summarizeStock,
  summarizeStockByMaterial,
  summarizeStockCost,
} from '@/features/owner/ledger-helpers';
import type { BranchStockRecord, SalaryRecord } from '@/types/domain';

function stock(partial: Partial<BranchStockRecord> & Pick<BranchStockRecord, 'id' | 'branchCode' | 'materialName' | 'qty' | 'unit' | 'date'>): BranchStockRecord {
  return {
    price: 0, note: '',
    recordedBy: 'Dewi Anggraini',
    createdAt: `${partial.date}T10:00:00+07:00`,
    ...partial,
  };
}

function salary(partial: Partial<SalaryRecord> & Pick<SalaryRecord, 'id' | 'branchCode' | 'employeeName' | 'amount' | 'date'>): SalaryRecord {
  return {
    note: '',
    recordedBy: 'Dewi Anggraini',
    createdAt: `${partial.date}T10:00:00+07:00`,
    ...partial,
  };
}

const stockSample: BranchStockRecord[] = [
  stock({ id: 'STK-0001', branchCode: 'KMG', materialName: 'Detergen Powder', qty: 30, unit: 'kg', date: '2026-12-01' }),
  stock({ id: 'STK-0002', branchCode: 'KMG', materialName: 'Detergen Powder', qty: 20, unit: 'kg', date: '2026-12-15' }),
  stock({ id: 'STK-0003', branchCode: 'DGO', materialName: 'Detergen Powder', qty: 25, unit: 'kg', date: '2026-12-02' }),
  stock({ id: 'STK-0004', branchCode: 'KMG', materialName: 'Plastik Packing', qty: 10, unit: 'roll', date: '2026-12-03' }),
  stock({ id: 'STK-0005', branchCode: 'KMG', materialName: 'Detergen Powder', qty: 15, unit: 'kg', date: '2026-11-03' }),
];

const salarySample: SalaryRecord[] = [
  salary({ id: 'SAL-0001', branchCode: 'KMG', employeeName: 'Rina Kartika', amount: 5_500_000, date: '2026-12-01' }),
  salary({ id: 'SAL-0002', branchCode: 'KMG', employeeName: 'Siti Aminah', amount: 4_200_000, date: '2026-12-01' }),
  salary({ id: 'SAL-0003', branchCode: 'KMG', employeeName: 'Rina Kartika', amount: 5_000_000, date: '2026-11-01' }),
  salary({ id: 'SAL-0004', branchCode: 'DGO', employeeName: 'Melati Kusuma', amount: 5_000_000, date: '2026-12-01' }),
];

const employees = [
  { name: 'Rina Kartika', branchCode: 'KMG' },
  { name: 'Siti Aminah', branchCode: 'KMG' },
  { name: 'Andi Kurniawan', branchCode: 'KMG' },
  { name: 'Melati Kusuma', branchCode: 'DGO' },
];

describe('ledger helpers', () => {
  it('formats month keys and labels in both languages', () => {
    expect(monthKeyOf('2026-12-16')).toBe('2026-12');
    expect(monthKeyOf('2026-12')).toBe('2026-12');
    expect(monthLabel('2026-12', 'id')).toBe('Desember 2026');
    expect(monthLabel('2026-12', 'en')).toBe('December 2026');
    expect(monthLabel('2026-08', 'id', true)).toBe('Agu 2026');
    expect(monthLabel('2026-08', 'en', true)).toBe('Aug 2026');
    expect(monthLabel('invalid', 'id')).toBe('invalid');
  });

  it('includes both endpoints', () => {
    expect(filterStockRecords(stockSample, 'ALL', { from: '2026-12-02', to: '2026-12-03' })).toHaveLength(2);
  });

  it('keeps stock units with kg as the default', () => {
    expect(DEFAULT_STOCK_UNIT).toBe('kg');
    expect(STOCK_UNITS).toContain('kg');
    expect(ledgerQty(30, 'kg')).toBe('30 kg');
    expect(ledgerQty(2.5, 'kg')).toBe('2,5 kg');
    expect(ledgerQty(1.25, 'L')).toBe('1,25 L');
    expect(ledgerQty(150, 'pcs')).toBe('150 pcs');
  });

  it('sorts records newest first', () => {
    expect(sortStockRecords(stockSample).map((record) => record.id)).toEqual(['STK-0002', 'STK-0004', 'STK-0003', 'STK-0001', 'STK-0005']);
    expect(sortSalaryRecords(salarySample).map((record) => record.id)).toEqual(['SAL-0001', 'SAL-0002', 'SAL-0004', 'SAL-0003']);
  });

  it('filters stock and salary records by branch and month', () => {
    expect(filterStockRecords(stockSample, 'KMG', { from: '2026-12-01', to: '2026-12-16' }).map((record) => record.id)).toEqual(['STK-0001', 'STK-0002', 'STK-0004']);
    expect(filterStockRecords(stockSample, 'ALL', { from: '2026-12-01', to: '2026-12-16' })).toHaveLength(4);
    expect(filterStockRecords(stockSample, 'MTG', { from: '2026-12-01', to: '2026-12-16' })).toEqual([]);
    expect(filterSalaryRecords(salarySample, 'ALL', { from: '2026-12-01', to: '2026-12-16' }).map((record) => record.id)).toEqual(['SAL-0001', 'SAL-0002', 'SAL-0004']);
    expect(filterSalaryRecords(salarySample, 'KMG', { from: '2026-12-01', to: '2026-12-16' })).toHaveLength(2);
  });

  it('builds stock suggestions from past entries, with the latest unit and quantity', () => {
    const suggestions = buildStockSuggestions(stockSample);
    expect(suggestions[0]).toEqual({ materialName: 'Detergen Powder', unit: 'kg', price: 0, qty: 20, count: 4, lastDate: '2026-12-15' });
    expect(suggestions[1]).toMatchObject({ materialName: 'Plastik Packing', unit: 'roll', qty: 10, count: 1 });
    expect(stockSuggestionsFor(suggestions, 'deter').map((item) => item.materialName)).toEqual(['Detergen Powder']);
    expect(stockSuggestionsFor(suggestions, 'plastik').map((item) => item.materialName)).toEqual(['Plastik Packing']);
    expect(stockSuggestionsFor(suggestions, 'tidak ada')).toEqual([]);
    expect(stockSuggestionsFor(suggestions, '', 1)).toHaveLength(1);
  });

  it('builds salary suggestions from branch history first, then the branch directory', () => {
    const suggestions = buildSalarySuggestions(salarySample, employees, 'KMG');
    expect(suggestions.map((item) => item.employeeName)).toEqual(['Rina Kartika', 'Siti Aminah', 'Andi Kurniawan']);
    expect(suggestions[0]).toMatchObject({ amount: 5_500_000, count: 2, lastDate: '2026-12-01', fromHistory: true });
    expect(suggestions[2]).toMatchObject({ amount: 0, count: 0, fromHistory: false });
    expect(salarySuggestionsFor(suggestions, 'rin').map((item) => item.employeeName)).toEqual(['Rina Kartika']);
    expect(salarySuggestionsFor(suggestions, 'melati')).toEqual([]);
    // A branch with no history still offers its employees from the directory.
    expect(buildSalarySuggestions([], employees, 'DGO').map((item) => item.employeeName)).toEqual(['Melati Kusuma']);
  });

  it('summarises stock receipts and salary totals', () => {
    const stockIn = filterStockRecords(stockSample, 'KMG', { from: '2026-12-01', to: '2026-12-16' });
    expect(summarizeStock(stockIn)).toEqual({ entries: 3, materials: 2 });

    const salaryIn = filterSalaryRecords(salarySample, 'KMG', { from: '2026-12-01', to: '2026-12-16' });
    expect(summarizeSalary(salaryIn)).toEqual({ entries: 2, employees: 2, total: 9_700_000 });
    expect(summarizeSalary([])).toEqual({ entries: 0, employees: 0, total: 0 });
  });

  it('totals quantity per material for the monthly recap', () => {
    const recap = summarizeStockByMaterial(filterStockRecords(stockSample, 'KMG', { from: '2026-12-01', to: '2026-12-16' }));
    expect(recap).toMatchObject([
      { materialName: 'Detergen Powder', unit: 'kg', qty: 50, entries: 2, lastDate: '2026-12-15' },
      { materialName: 'Plastik Packing', unit: 'roll', qty: 10, entries: 1, lastDate: '2026-12-03' },
    ]);
  });

  it('estimates stock cost from catalog prices and flags materials outside the catalog', () => {
    const materials = [
      { name: 'Detergen Powder', unit: 'kg', costPerUnit: 30_000 },
      { name: 'Plastik Packing', unit: 'roll', costPerUnit: 45_000 },
    ];
    const kmgDec = filterStockRecords(stockSample, 'KMG', { from: '2026-12-01', to: '2026-12-16' });
    expect(summarizeStockCost(kmgDec, materials)).toMatchObject({ total: 1_950_000, pricedEntries: 3, unpricedEntries: 0 });

    const withCustom = [
      ...kmgDec,
      stock({ id: 'STK-0099', branchCode: 'KMG', materialName: 'Soda Api', qty: 5, unit: 'kg', date: '2026-12-16' }),
      stock({ id: 'STK-0100', branchCode: 'KMG', materialName: 'Detergen Powder', qty: 2, unit: 'L', date: '2026-12-16' }),
    ];
    expect(summarizeStockCost(withCustom, materials)).toMatchObject({
      total: 1_950_000,
      pricedEntries: 3,
      unpricedEntries: 2,
    });
    expect(summarizeStockCost([], materials)).toMatchObject({ total: 0, pricedEntries: 0, unpricedEntries: 0 });
  });

  it('summarises what each branch received and paid in a month', () => {
    const rows = summarizeBranchMonth(['KMG', 'DGO', 'MTG'], stockSample, salarySample, { from: '2026-12-01', to: '2026-12-16' });
    expect(rows[0]).toMatchObject({ branchCode: 'KMG', stockEntries: 3, salaryEntries: 2, salaryTotal: 9_700_000, employees: 2 });
    expect(rows[0].materials.map((item) => `${item.materialName} ${item.qty} ${item.unit}`)).toEqual(['Detergen Powder 50 kg', 'Plastik Packing 10 roll']);
    expect(rows[1]).toMatchObject({ branchCode: 'DGO', stockEntries: 1, salaryEntries: 1, salaryTotal: 5_000_000, employees: 1 });
    expect(rows[2]).toMatchObject({ branchCode: 'MTG', stockEntries: 0, salaryEntries: 0, salaryTotal: 0, employees: 0 });
    expect(rows[2].materials).toEqual([]);
  });
});
