import { formatDecimal } from '@/lib/format';
import { isDateInRange, type DateRange } from '@/lib/date-range';
import type { BranchStockRecord, SalaryRecord } from '@/types/domain';

export { monthKeyOf, monthLabel } from '@/lib/date-range';

export const STOCK_UNITS = ['kg', 'L', 'pcs', 'roll', 'pack'] as const;
export const DEFAULT_STOCK_UNIT: string = 'kg';

/** 30 kg · 2,5 kg · 150 pcs — whole numbers stay compact, decimals keep up to 2 places. */
export function ledgerQty(qty: number, unit: string): string {
  const digits = Number.isInteger(qty) ? 0 : Math.round(qty * 10) === qty * 10 ? 1 : 2;
  return `${formatDecimal(qty, digits)} ${unit}`;
}

/** Value of one stock receipt: quantity × recorded unit price (rupiah). */
export function stockRecordValue(record: Pick<BranchStockRecord, 'qty' | 'price'>): number {
  return Math.round(record.qty * (record.price > 0 ? record.price : 0));
}

/** Newest first: by date, then by the moment it was recorded, then by entry id. */
export function sortStockRecords(records: BranchStockRecord[]): BranchStockRecord[] {
  return records
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

export function sortSalaryRecords(records: SalaryRecord[]): SalaryRecord[] {
  return records
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

/** Records of one branch (or every branch for "ALL") whose date falls inside the inclusive range. */
export function filterStockRecords(records: BranchStockRecord[], branch: string, range?: DateRange): BranchStockRecord[] {
  return records.filter(
    (record) =>
      (branch === 'ALL' || record.branchCode === branch) &&
      (!range || isDateInRange(record.date, range.from, range.to)),
  );
}

export function filterSalaryRecords(records: SalaryRecord[], branch: string, range?: DateRange): SalaryRecord[] {
  return records.filter(
    (record) =>
      (branch === 'ALL' || record.branchCode === branch) &&
      (!range || isDateInRange(record.date, range.from, range.to)),
  );
}

/* ------------------------------------------------------------------ */
/* Suggestions from what the owner has typed before                    */
/* ------------------------------------------------------------------ */

export interface StockSuggestion {
  materialName: string;
  unit: string;
  qty: number;
  /** Latest unit price recorded for this material (rupiah). */
  price: number;
  count: number;
  lastDate: string;
}

/** Distinct material names recorded before; the latest unit, quantity & price win, most recorded first. */
export function buildStockSuggestions(records: BranchStockRecord[]): StockSuggestion[] {
  const map = new Map<string, StockSuggestion>();
  const newestFirst = records
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  for (const record of newestFirst) {
    const name = record.materialName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (record.date > existing.lastDate) existing.lastDate = record.date;
      if (existing.price <= 0 && record.price > 0) existing.price = record.price;
    } else {
      map.set(key, {
        materialName: name,
        unit: record.unit,
        qty: record.qty,
        price: record.price > 0 ? record.price : 0,
        count: 1,
        lastDate: record.date,
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      b.count - a.count ||
      (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : a.materialName.localeCompare(b.materialName)),
  );
}

export function stockSuggestionsFor(suggestions: StockSuggestion[], query = '', limit = 6): StockSuggestion[] {
  const q = query.trim().toLowerCase();
  return suggestions.filter((item) => !q || item.materialName.toLowerCase().includes(q)).slice(0, limit);
}

export interface SalarySuggestion {
  employeeName: string;
  amount: number;
  count: number;
  lastDate: string;
  fromHistory: boolean;
}

/**
 * People to pick from when recording a salary for one branch: names already recorded there
 * (with their latest salary), then the rest of that branch's employee directory.
 */
export function buildSalarySuggestions(
  records: SalaryRecord[],
  employees: { name: string; branchCode: string }[],
  branchCode: string,
): SalarySuggestion[] {
  const map = new Map<string, SalarySuggestion>();
  const branchRecords = records
    .filter((record) => record.branchCode === branchCode)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  for (const record of branchRecords) {
    const name = record.employeeName.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (record.date > existing.lastDate) existing.lastDate = record.date;
    } else {
      map.set(key, { employeeName: name, amount: record.amount, count: 1, lastDate: record.date, fromHistory: true });
    }
  }
  for (const employee of employees) {
    if (employee.branchCode !== branchCode) continue;
    const key = employee.name.trim().toLowerCase();
    if (!key || map.has(key)) continue;
    map.set(key, { employeeName: employee.name, amount: 0, count: 0, lastDate: '', fromHistory: false });
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || Number(b.fromHistory) - Number(a.fromHistory) || a.employeeName.localeCompare(b.employeeName),
  );
}

export function salarySuggestionsFor(suggestions: SalarySuggestion[], query = '', limit = 6): SalarySuggestion[] {
  const q = query.trim().toLowerCase();
  return suggestions.filter((item) => !q || item.employeeName.toLowerCase().includes(q)).slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Summaries for the date-range report                                 */
/* ------------------------------------------------------------------ */

export interface StockSummary {
  entries: number;
  materials: number;
}

export function summarizeStock(records: BranchStockRecord[]): StockSummary {
  const names = new Set(records.map((record) => record.materialName.trim().toLowerCase()));
  return { entries: records.length, materials: names.size };
}

export interface StockCostSummary {
  /** Total value of the recorded stock: recorded unit price × quantity. */
  total: number;
  /** Records that count towards the total (typed price or catalog price). */
  pricedEntries: number;
  /** Records without a recorded price and no catalog match (same unit). */
  unpricedEntries: number;
  /** Records valued with the unit price typed when the stock was recorded. */
  recordedEntries: number;
  /** Records valued from the material catalog because the saved price was empty. */
  catalogEntries: number;
}

/**
 * Total what the recorded stock cost. The unit price typed on each stock receipt wins;
 * older records without a price fall back to the catalog price for matching material & unit.
 */
export function summarizeStockCost(
  records: BranchStockRecord[],
  materials: { name: string; unit?: string; costPerUnit: number }[],
): StockCostSummary {
  const catalog = new Map<string, { costPerUnit: number; unit?: string }>();
  for (const material of materials) {
    const key = material.name.trim().toLowerCase();
    if (key && !catalog.has(key)) catalog.set(key, { costPerUnit: material.costPerUnit, unit: material.unit });
  }
  let total = 0;
  let pricedEntries = 0;
  let unpricedEntries = 0;
  let recordedEntries = 0;
  let catalogEntries = 0;
  for (const record of records) {
    if (record.price > 0) {
      recordedEntries += 1;
      pricedEntries += 1;
      total += record.qty * record.price;
      continue;
    }
    const match = catalog.get(record.materialName.trim().toLowerCase());
    if (!match || (match.unit && match.unit !== record.unit)) {
      unpricedEntries += 1;
      continue;
    }
    catalogEntries += 1;
    pricedEntries += 1;
    total += record.qty * match.costPerUnit;
  }
  return { total: Math.round(total), pricedEntries, unpricedEntries, recordedEntries, catalogEntries };
}

export interface SalarySummary {
  entries: number;
  employees: number;
  total: number;
}

export function summarizeSalary(records: SalaryRecord[]): SalarySummary {
  const total = records.reduce((sum, record) => sum + record.amount, 0);
  const employees = new Set(records.map((record) => record.employeeName.trim().toLowerCase())).size;
  return { entries: records.length, employees, total };
}

export interface MaterialSummary {
  materialName: string;
  unit: string;
  qty: number;
  entries: number;
  lastDate: string;
  /** Most recent unit price recorded for this material (rupiah). */
  lastPrice: number;
  /** Total value of every receipt of this material (recorded unit price × quantity). */
  value: number;
}

/** Total quantity per material + unit for a set of stock records ("Detergen Powder · 60 kg"). */
export function summarizeStockByMaterial(records: BranchStockRecord[]): MaterialSummary[] {
  const map = new Map<string, MaterialSummary>();
  for (const record of records) {
    const materialName = record.materialName.trim();
    const key = `${materialName.toLowerCase()}|${record.unit}`;
    const existing = map.get(key);
    const price = record.price > 0 ? record.price : 0;
    if (existing) {
      existing.qty = Math.round((existing.qty + record.qty) * 100) / 100;
      existing.entries += 1;
      existing.value += Math.round(record.qty * price);
      const previousLastDate = existing.lastDate;
      if (record.date > previousLastDate) existing.lastDate = record.date;
      if (price > 0 && record.date >= previousLastDate) existing.lastPrice = price;
    } else {
      map.set(key, {
        materialName,
        unit: record.unit,
        qty: record.qty,
        entries: 1,
        lastDate: record.date,
        lastPrice: price,
        value: Math.round(record.qty * price),
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.entries - a.entries || a.materialName.localeCompare(b.materialName) || a.unit.localeCompare(b.unit),
  );
}

export interface BranchMonthSummary {
  branchCode: string;
  stockEntries: number;
  materials: MaterialSummary[];
  salaryEntries: number;
  salaryTotal: number;
  employees: number;
}

/** For every branch: what stock arrived in the date range (per material) and how much salary was recorded. */
export function summarizeBranchMonth(
  branchCodes: string[],
  stock: BranchStockRecord[],
  salary: SalaryRecord[],
  range: DateRange,
): BranchMonthSummary[] {
  return branchCodes.map((code) => {
    const stockIn = filterStockRecords(stock, code, range);
    const salaryIn = filterSalaryRecords(salary, code, range);
    const salarySummary = summarizeSalary(salaryIn);
    return {
      branchCode: code,
      stockEntries: stockIn.length,
      materials: summarizeStockByMaterial(stockIn),
      salaryEntries: salaryIn.length,
      salaryTotal: salarySummary.total,
      employees: salarySummary.employees,
    };
  });
}
