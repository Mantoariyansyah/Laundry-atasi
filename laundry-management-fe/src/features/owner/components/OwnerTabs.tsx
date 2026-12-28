import { isDateInRange } from '@/lib/date-range';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { catalogApi } from '@/services/catalog.service';
import { inventoryApi } from '@/services/inventory.service';

export type InventoryTabKey = 'overview' | 'stock' | 'salary' | 'report';

/**
 * Branch pill shown beside Owner page titles. The branch is picked once in the header scope
 * dropdown; the active scope (a branch name, or "Semua N cabang") is echoed in the title.
 */
export function BranchScopeTag() {
  const { tr } = useI18n();
  const { scope, scopeLabel, branches } = useBranchScope();
  const label =
    scope === 'ALL'
      ? tr(`Semua ${branches.length || 8} cabang`, `All ${branches.length || 8} branches`)
      : scopeLabel;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-3 py-1 text-[11.5px] font-semibold whitespace-nowrap text-forest-600">
      <Store className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

/**
 * Inventory module tabs — same segmented pill bar as "Manajemen Pesanan":
 * a white rounded card holding equal-width buttons, the active one filled deep forest,
 * with record counts (scoped to the selected branch) on the two ledgers.
 */
export function InventoryTabs({ active }: { active: InventoryTabKey }) {
  const { tr } = useI18n();
  const { scope } = useBranchScope();
  const { from, to } = useDateRangeScope();
  const { data: stock = [] } = useQuery({ queryKey: ['branch-stock-records'], queryFn: inventoryApi.stockRecords });
  const { data: salary = [] } = useQuery({ queryKey: ['salary-records'], queryFn: inventoryApi.salaryRecords });

  const counts: Partial<Record<InventoryTabKey, number>> = {
    stock: stock.filter((record) => (scope === 'ALL' || record.branchCode === scope) && isDateInRange(record.date, from, to)).length,
    salary: salary.filter((record) => (scope === 'ALL' || record.branchCode === scope) && isDateInRange(record.date, from, to)).length,
  };

  const tabs: { key: InventoryTabKey; to: string; label: string }[] = [
    { key: 'overview', to: '/owner/inventory', label: tr('Ringkasan', 'Overview') },
    { key: 'stock', to: '/owner/inventory/stock', label: tr('Pencatatan stok', 'Stock records') },
    { key: 'salary', to: '/owner/inventory/salary', label: tr('Gaji karyawan', 'Employee salaries') },
    { key: 'report', to: '/owner/inventory/report', label: tr('Riwayat & laporan', 'History & reports') },
  ];

  return (
    <div
      className="grid grid-cols-2 gap-2 rounded-[18px] border border-line bg-surface p-2 shadow-card sm:grid-cols-4"
      role="tablist"
      aria-label={tr('Menu inventaris', 'Inventory sections')}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        const count = counts[tab.key];
        return (
          <Link
            key={tab.key}
            to={tab.to}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'flex h-11 items-center justify-center gap-1.5 rounded-[12px] px-2 text-[12px] font-semibold transition-colors sm:gap-2 sm:px-4 sm:text-[12.5px]',
              isActive
                ? 'bg-forest-800 text-white shadow-[0_4px_12px_rgba(13,53,33,0.22)]'
                : 'text-ink-2 hover:bg-tint-2',
            )}
          >
            <span className="truncate">{tab.label}</span>
            {count !== undefined ? (
              <span
                className={cn(
                  'numeric shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                  isActive ? 'bg-white/15 text-mint' : 'bg-chip text-muted',
                )}
              >
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}

export type ServicesTabKey = 'pricing' | 'list';

/**
 * Service module tabs — same segmented pill bar as "Manajemen Pesanan" and "Manajemen Inventaris".
 * Flow runs categories first ("Kategori & harga"), then services ("Daftar layanan").
 */
export function ServicesTabs({ active }: { active: ServicesTabKey }) {
  const { tr } = useI18n();
  const { data: services = [] } = useQuery({ queryKey: ['services'], queryFn: catalogApi.services });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories });
  const tabs: { key: ServicesTabKey; to: string; label: string; count: number }[] = [
    { key: 'pricing', to: '/owner/services', label: tr('Kategori & harga', 'Categories & pricing'), count: categories.length },
    { key: 'list', to: '/owner/services/list', label: tr('Daftar layanan', 'Service list'), count: services.length },
  ];

  return (
    <div
      className="grid grid-cols-2 gap-2 rounded-[18px] border border-line bg-surface p-2 shadow-card"
      role="tablist"
      aria-label={tr('Menu layanan', 'Service sections')}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            to={tab.to}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'flex h-11 items-center justify-center gap-1.5 rounded-[12px] px-2 text-[12px] font-semibold transition-colors sm:gap-2 sm:px-4 sm:text-[12.5px]',
              isActive
                ? 'bg-forest-800 text-white shadow-[0_4px_12px_rgba(13,53,33,0.22)]'
                : 'text-ink-2 hover:bg-tint-2',
            )}
          >
            <span className="truncate">{tab.label}</span>
            <span
              className={cn(
                'numeric shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                isActive ? 'bg-white/15 text-mint' : 'bg-chip text-muted',
              )}
            >
              {tab.count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}


