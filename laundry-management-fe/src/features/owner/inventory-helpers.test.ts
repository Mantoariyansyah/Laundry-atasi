import { describe, expect, it } from 'vitest';
import {
  coverageLabel,
  lowStockSummary,
  movementQty,
  qtyUnit,
  shortBranchName,
  TRANSFER_STATUS_TONE,
  transferItemsSummary,
  transferLastUpdate,
  transferRouteLabel,
  transferStatusNote,
} from '@/features/owner/inventory-helpers';
import type { Material, StockMovement, Transfer } from '@/types/domain';

const materials: Material[] = [
  { id: 'mat-detergen', name: 'Detergen Powder', unit: 'kg', minLevel: 40, costPerUnit: 30000, usagePerWeek: 28, stock: { KMG: 86, DGO: 34 } },
  { id: 'mat-pewangi', name: 'Pewangi & Softener', unit: 'L', minLevel: 20, costPerUnit: 42000, usagePerWeek: 11, stock: { KMG: 44, DGO: 26 } },
];

const branches = [
  { code: 'KMG', name: 'Atasi Kemang' },
  { code: 'DGO', name: 'Atasi Dago' },
  { code: 'BSD', name: 'Atasi BSD' },
];

const pendingTransfer: Transfer = {
  id: 'TRF-0241',
  fromCode: 'KMG',
  toCode: 'DGO',
  items: [{ materialId: 'mat-detergen', qty: 20 }],
  requestedBy: 'Rina Kartika',
  requestedAt: '2026-12-16T09:20:00+07:00',
  status: 'Pending',
  lastUpdateLabel: 'Rina Kartika · 16 Dec 09:20',
};

describe('quantity formatting', () => {
  it('keeps whole numbers compact and shows one decimal for fractions', () => {
    expect(qtyUnit(20, 'kg')).toBe('20 kg');
    expect(qtyUnit(2.5, 'kg')).toBe('2,5 kg');
    expect(qtyUnit(420, 'pcs')).toBe('420 pcs');
    expect(qtyUnit(1.25, 'L')).toBe('1,3 L');
  });

  it('formats stock coverage in weeks with one decimal', () => {
    expect(coverageLabel(1.5)).toBe('1,5 wks');
    expect(coverageLabel(2)).toBe('2,0 wks');
  });

  it('drops the "Atasi " prefix for compact branch names', () => {
    expect(shortBranchName('Atasi Dago')).toBe('Dago');
    expect(shortBranchName('Atasi BSD')).toBe('Atasi BSD'.replace('Atasi ', ''));
  });
});

describe('transfer helpers', () => {
  it('summarises the first item and lists extras separately', () => {
    const single = transferItemsSummary(pendingTransfer, materials);
    expect(single).toEqual({ first: 'Detergen Powder · 20 kg', extra: null });

    const multi: Transfer = {
      ...pendingTransfer,
      items: [
        { materialId: 'mat-pewangi', qty: 10 },
        { materialId: 'mat-detergen', qty: 4 },
      ],
    };
    expect(transferItemsSummary(multi, materials)).toEqual({
      first: 'Pewangi & Softener · 10 L',
      extra: '+ Detergen Powder · 4 kg',
    });
  });

  it('falls back to the material id when the material is unknown', () => {
    const transfer: Transfer = { ...pendingTransfer, items: [{ materialId: 'mat-unknown', qty: 3 }] };
    expect(transferItemsSummary(transfer, materials).first).toBe('mat-unknown · 3');
  });

  it('builds a compact route label and falls back to branch codes', () => {
    expect(transferRouteLabel(pendingTransfer, branches)).toBe('Kemang → Dago');
    expect(transferRouteLabel({ ...pendingTransfer, toCode: 'XXX' }, branches)).toBe('Kemang → XXX');
  });

  it('describes the latest status per transfer state', () => {
    expect(transferStatusNote(pendingTransfer)).toBe('Rina Kartika · 16 Dec 09:20');
    expect(transferStatusNote({ ...pendingTransfer, lastUpdateLabel: undefined })).toBe('Awaiting owner approval');
    expect(
      transferStatusNote({ ...pendingTransfer, status: 'Approved', approvedBy: 'Dewi Anggraini' }),
    ).toBe('Approved by Dewi Anggraini');
    expect(transferStatusNote({ ...pendingTransfer, status: 'Approved' })).toBe('Approved by owner');
    expect(
      transferStatusNote({ ...pendingTransfer, status: 'Received', receivedBy: 'Melati Kusuma' }),
    ).toBe('Received by Melati Kusuma');
    expect(
      transferStatusNote({ ...pendingTransfer, status: 'Rejected', approvedBy: 'Dewi Anggraini' }),
    ).toBe('Rejected by Dewi Anggraini');
    expect(transferStatusNote({ ...pendingTransfer, status: 'Rejected' })).toBe('Rejected by owner');
  });

  it('returns the last update label together with its timestamp when available', () => {
    expect(
      transferLastUpdate({
        ...pendingTransfer,
        status: 'Received',
        receivedBy: 'Melati Kusuma',
        receivedAt: '2026-12-16T11:05:00+07:00',
      }),
    ).toEqual({ label: 'Received by Melati Kusuma', time: '2026-12-16T11:05:00+07:00' });

    expect(
      transferLastUpdate({
        ...pendingTransfer,
        status: 'Approved',
        approvedBy: 'Dewi Anggraini',
        approvedAt: '2026-12-16T10:00:00+07:00',
      }),
    ).toEqual({ label: 'Approved by Dewi Anggraini', time: '2026-12-16T10:00:00+07:00' });

    expect(
      transferLastUpdate({
        ...pendingTransfer,
        status: 'Rejected',
        approvedBy: 'Dewi Anggraini',
        approvedAt: '2026-12-16T10:05:00+07:00',
      }),
    ).toEqual({ label: 'Rejected by Dewi Anggraini', time: '2026-12-16T10:05:00+07:00' });

    expect(
      transferLastUpdate({ ...pendingTransfer, status: 'Approved', approvedAt: '2026-12-16T10:00:00+07:00' }),
    ).toEqual({ label: 'Approved by owner', time: '2026-12-16T10:00:00+07:00' });

    expect(transferLastUpdate(pendingTransfer)).toEqual({ label: 'Rina Kartika · 16 Dec 09:20', time: null });
    expect(transferLastUpdate({ ...pendingTransfer, lastUpdateLabel: undefined })).toEqual({
      label: 'No action yet',
      time: null,
    });
  });

  it('maps every transfer status to a pill tone', () => {
    expect(TRANSFER_STATUS_TONE).toEqual({
      Pending: 'amber',
      Approved: 'info',
      Received: 'success',
      Rejected: 'danger',
    });
  });
});

describe('movementQty', () => {
  const base: StockMovement = {
    id: 'mv-001',
    date: '2026-12-16T10:02:00+07:00',
    type: 'Stock in',
    branchCode: 'KMG',
    materialId: 'mat-detergen',
    qty: 40,
    reference: 'INV-8821',
    recordedBy: 'Rina Kartika',
  };

  it('signs stock in and stock out movements', () => {
    expect(movementQty(base, 'kg')).toEqual({ text: '+40 kg', positive: true, neutral: false });
    expect(movementQty({ ...base, type: 'Stock out', qty: 12 }, 'kg')).toEqual({
      text: '−12 kg',
      positive: false,
      neutral: false,
    });
  });

  it('signs transfers from the perspective of the branch being viewed', () => {
    const transfer: StockMovement = { ...base, type: 'Transfer', branchCode: 'KMG', toBranchCode: 'DGO', qty: 20 };
    expect(movementQty(transfer, 'kg', 'DGO')).toEqual({ text: '+20 kg', positive: true, neutral: false });
    expect(movementQty(transfer, 'kg', 'KMG')).toEqual({ text: '−20 kg', positive: false, neutral: false });
    expect(movementQty(transfer, 'kg', 'BSD')).toEqual({ text: '20 kg', positive: false, neutral: true });
    expect(movementQty(transfer, 'kg')).toEqual({ text: '20 kg', positive: false, neutral: true });
  });
});

describe('lowStockSummary', () => {
  it('summarises low-stock items and affected branches', () => {
    expect(
      lowStockSummary({ lowStockCount: 9, lowBranchesCount: 6, totalBranches: 8, healthyBranchesCount: 2 }),
    ).toBe('9 items across 6 of 8 branches');
  });
});
