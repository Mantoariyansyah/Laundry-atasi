import type { Material, StockMovement, Transfer, TransferStatus } from '@/types/domain';

/** 20 kg · 2,5 kg · 420 pcs — keeps whole numbers compact for stock displays. */
export function qtyUnit(qty: number, unit: string): string {
  const digits = Number.isInteger(qty) ? 0 : 1;
  return `${qty.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: 1 })} ${unit}`;
}

export function coverageLabel(weeks: number): string {
  return `${weeks.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} wks`;
}

export function shortBranchName(name: string): string {
  return name.replace('Atasi ', '');
}

export function transferItemsSummary(transfer: Transfer, materials: Material[]): { first: string; extra: string | null } {
  const parts = transfer.items.map((item) => {
    const material = materials.find((entry) => entry.id === item.materialId);
    return `${material?.name ?? item.materialId} · ${qtyUnit(item.qty, material?.unit ?? '')}`.trim();
  });
  return { first: parts[0] ?? '—', extra: parts.length > 1 ? `+ ${parts.slice(1).join(' · ')}` : null };
}

export function transferRouteLabel(transfer: Transfer, branches: { code: string; name: string }[]): string {
  const from = branches.find((branch) => branch.code === transfer.fromCode);
  const to = branches.find((branch) => branch.code === transfer.toCode);
  return `${from ? shortBranchName(from.name) : transfer.fromCode} → ${to ? shortBranchName(to.name) : transfer.toCode}`;
}

export function transferStatusNote(transfer: Transfer): string {
  switch (transfer.status) {
    case 'Pending':
      return transfer.lastUpdateLabel ?? 'Awaiting owner approval';
    case 'Approved':
      return transfer.approvedBy ? `Approved by ${transfer.approvedBy}` : 'Approved by owner';
    case 'Received':
      return transfer.receivedBy ? `Received by ${transfer.receivedBy}` : 'Received at destination';
    case 'Rejected':
      return transfer.approvedBy ? `Rejected by ${transfer.approvedBy}` : 'Rejected by owner';
    default:
      return '';
  }
}

export function transferLastUpdate(transfer: Transfer): { label: string; time: string | null } {
  if (transfer.status === 'Received' && transfer.receivedAt) {
    return { label: `Received by ${transfer.receivedBy ?? 'destination branch'}`, time: transfer.receivedAt };
  }
  if ((transfer.status === 'Approved' || transfer.status === 'Rejected') && transfer.approvedAt) {
    return {
      label: `${transfer.status === 'Approved' ? 'Approved' : 'Rejected'} by ${transfer.approvedBy ?? 'owner'}`,
      time: transfer.approvedAt,
    };
  }
  if (transfer.lastUpdateLabel) return { label: transfer.lastUpdateLabel, time: null };
  return { label: 'No action yet', time: null };
}

export const TRANSFER_STATUS_TONE: Record<TransferStatus, 'amber' | 'info' | 'success' | 'danger'> = {
  Pending: 'amber',
  Approved: 'info',
  Received: 'success',
  Rejected: 'danger',
};

export function movementQty(movement: StockMovement, materialUnit: string, perspectiveBranch?: string): { text: string; positive: boolean; neutral: boolean } {
  const amount = qtyUnit(movement.qty, materialUnit);
  if (movement.type === 'Stock in') return { text: `+${amount}`, positive: true, neutral: false };
  if (movement.type === 'Stock out') return { text: `−${amount}`, positive: false, neutral: false };
  // Transfer: negative for the source branch, positive for the destination.
  if (perspectiveBranch && movement.toBranchCode === perspectiveBranch && movement.branchCode !== perspectiveBranch) {
    return { text: `+${amount}`, positive: true, neutral: false };
  }
  if (perspectiveBranch && movement.branchCode === perspectiveBranch && movement.toBranchCode) {
    return { text: `−${amount}`, positive: false, neutral: false };
  }
  return { text: amount, positive: false, neutral: true };
}

export function lowStockSummary(overview: { lowStockCount: number; lowBranchesCount: number; totalBranches: number; healthyBranchesCount: number }): string {
  return `${overview.lowStockCount} items across ${overview.lowBranchesCount} of ${overview.totalBranches} branches`;
}
