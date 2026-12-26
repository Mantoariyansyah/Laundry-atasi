import { formatDateRangeLabel, isDateInRange } from '@/lib/date-range';
import { useMemo, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, ClipboardList, Download } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Select,
  Skeleton,
  StagePill,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  pageCount,
} from '@/components/ui';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { BranchScopeTag } from '@/features/owner/components/OwnerTabs';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useResetPage } from '@/hooks/useResetPage';
import { useToast } from '@/hooks/useToast';
import { downloadCsv } from '@/lib/csv';
import { cn } from '@/lib/cn';
import { formatIDR, formatNumber, formatTime } from '@/lib/format';
import { PIPELINE_ORDER, qtySummary } from '@/lib/labels';
import { useI18n } from '@/i18n/useI18n';
import { paymentMethodLabel, paymentStatusLabel, stageLabel } from '@/i18n/domain-labels';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';
import type { ProductionStage } from '@/types/domain';

export const Route = createFileRoute('/owner/orders/')({
  component: OwnerOrdersPage,
});

type TabKey = 'all' | 'in-process' | 'completed';
type StageFilter = 'all' | 'Washing' | 'Drying' | 'Ironing' | 'Packing' | 'Ready for pickup';
type SortKey = 'createdAt' | 'customerName' | 'total';
type SortDir = 'asc' | 'desc';

interface SortState {
  key: SortKey;
  dir: SortDir;
}

const PAGE_SIZE = 8;

/** Dropdown inside the "Dalam Proses" tab: the production stages still being worked on at the till. */
const PROCESS_STAGES: { value: StageFilter; labelId: string; labelEn: string }[] = [
  { value: 'all', labelId: 'Semua tahap proses', labelEn: 'All process stages' },
  { value: 'Washing', labelId: 'Dicuci', labelEn: 'Washing' },
  { value: 'Drying', labelId: 'Dikeringkan', labelEn: 'Drying' },
  { value: 'Ironing', labelId: 'Setrika', labelEn: 'Ironing' },
  { value: 'Packing', labelId: 'Dikemas', labelEn: 'Packing' },
  { value: 'Ready for pickup', labelId: 'Siap diambil', labelEn: 'Ready for pickup' },
];

function SortableHeader({
  label,
  column,
  sort,
  onSort,
  align = 'left',
}: {
  label: string;
  column: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
  align?: 'left' | 'right';
}) {
  const { tr } = useI18n();
  const active = sort.key === column;
  const stateLabel = active
    ? sort.dir === 'asc'
      ? tr('urut naik', 'sorted ascending')
      : tr('urut turun', 'sorted descending')
    : tr('klik untuk mengurutkan', 'click to sort');
  return (
    <Th align={align}>
      <button
        type="button"
        onClick={() => onSort(column)}
        aria-label={`${label}: ${stateLabel}`}
        title={`${label} · ${stateLabel}`}
        className={cn(
          'group inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.06em] uppercase transition-colors',
          active ? 'text-ink' : 'text-muted hover:text-ink',
        )}
      >
        {label}
        <span className="inline-flex flex-col leading-none" aria-hidden="true">
          <ChevronUp
            className={cn(
              '-mb-[3px] h-3 w-3 transition-colors',
              active && sort.dir === 'asc' ? 'text-forest-600' : 'text-faint/50 group-hover:text-muted',
            )}
            strokeWidth={2.4}
          />
          <ChevronDown
            className={cn(
              'h-3 w-3 transition-colors',
              active && sort.dir === 'desc' ? 'text-forest-600' : 'text-faint/50 group-hover:text-muted',
            )}
            strokeWidth={2.4}
          />
        </span>
      </button>
    </Th>
  );
}

function OwnerOrdersPage() {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const { scope, scopeLabel, branches, branchName } = useBranchScope();
  const { from, to } = useDateRangeScope();
  const rangeText = formatDateRangeLabel(from, to, locale);

  const [filter, setFilter] = useState<TabKey>('all');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [sort, setSort] = useState<SortState>({ key: 'createdAt', dir: 'desc' });
  const [page, setPage] = useResetPage(`${scope}|${from}_${to}|${filter}|${stageFilter}|${sort.key}|${sort.dir}`);

  const { data: orders = [], isPending, isError, refetch } = useQuery({ queryKey: ['orders'], queryFn: catalogApi.orders });
  const { data: dashboard } = useQuery({
    queryKey: ['owner-dashboard', scope, from, to],
    queryFn: () => ownerApi.dashboard(scope, from, to),
  });

  const scopedOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          (scope === 'ALL' || order.branchCode === scope) && isDateInRange(order.createdAt, from, to),
      ),
    [orders, scope, from, to],
  );

  const counts = useMemo(() => {
    const completed = scopedOrders.filter((order) => order.stage === 'Completed').length;
    return { all: scopedOrders.length, 'in-process': scopedOrders.length - completed, completed };
  }, [scopedOrders]);

  const pipeline = useMemo(() => {
    const result = {} as Record<ProductionStage, number>;
    for (const stage of PIPELINE_ORDER) result[stage] = 0;
    for (const order of scopedOrders) {
      if (order.paymentStatus === 'Paid') result[order.stage] += 1;
    }
    return result;
  }, [scopedOrders]);

  const filtered = useMemo(() => {
    const list = scopedOrders.filter((order) => {
      if (filter === 'completed') return order.stage === 'Completed';
      if (filter === 'in-process') {
        if (order.stage === 'Completed') return false;
        return stageFilter === 'all' || order.stage === stageFilter;
      }
      return true;
    });
    const direction = sort.dir === 'asc' ? 1 : -1;
    return list.slice().sort((a, b) => {
      if (sort.key === 'customerName') return a.customerName.localeCompare(b.customerName) * direction;
      if (sort.key === 'total') return (a.total - b.total) * direction;
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * direction;
    });
  }, [scopedOrders, filter, stageFilter, sort]);

  const pages = pageCount(filtered.length, PAGE_SIZE);
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = filtered.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(filtered.length, currentPage * PAGE_SIZE);

  const tabs: { value: TabKey; label: string; count: number }[] = [
    { value: 'all', label: tr('Semua Pesanan', 'All Orders'), count: counts.all },
    { value: 'in-process', label: tr('Dalam Proses', 'In Process'), count: counts['in-process'] },
    { value: 'completed', label: tr('Selesai', 'Completed'), count: counts.completed },
  ];

  const stageFilterLabel =
    stageFilter === 'all'
      ? ''
      : tr(
        PROCESS_STAGES.find((option) => option.value === stageFilter)?.labelId ?? stageFilter,
        PROCESS_STAGES.find((option) => option.value === stageFilter)?.labelEn ?? stageFilter,
      );

  const toggleSort = (key: SortKey) => {
    setSort((prev) => {
      if (prev.key === key) return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
      return { key, dir: key === 'customerName' ? 'asc' : 'desc' };
    });
  };

  const hasActiveFilter = filter !== 'all' || stageFilter !== 'all';
  const clearFilters = () => {
    setFilter('all');
    setStageFilter('all');
    setSort({ key: 'createdAt', dir: 'desc' });
  };

  const exportCsv = () => {
    const filename = `atasi-orders-${scope.toLowerCase()}-${from}_${to}.csv`;
    downloadCsv(
      filename,
      ['Order', 'Created', 'Customer', 'Phone', 'Branch', 'Services', 'Quantity', 'Amount (Rp)', 'Payment', 'Payment status', 'Stage', 'Cashier'],
      filtered.map((order) => [
        order.id,
        order.createdAt,
        order.customerName,
        order.customerPhone,
        order.branchCode,
        order.items.map((item) => item.name).join(', '),
        qtySummary(order.items),
        order.total,
        order.paymentMethod,
        order.paymentStatus,
        order.stage,
        order.cashier,
      ]),
    );
    toast.success(
      tr('Pesanan diekspor', 'Orders exported'),
      tr(`${filtered.length} pesanan disimpan ke ${filename}`, `${filtered.length} orders saved to ${filename}`),
    );
  };

  if (isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-[96px] rounded-[22px]" />
        <Skeleton className="h-[52px] rounded-[18px]" />
        <Card className="p-5">
          <TableSkeleton rows={8} cols={9} />
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={tr('Kami tidak dapat memuat daftar pesanan', 'We couldn’t load the order list')}
        description={tr('Daftar pesanan tidak merespons. Tiket Anda aman — periksa koneksi dan coba lagi.', 'The orders didn’t respond. Your tickets are safe — check your connection and try again.')}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  const scopeSuffix =
    scope === 'ALL'
      ? tr(`di ${branches.length || 8} cabang`, `across ${branches.length || 8} branches`)
      : tr(`di ${scopeLabel}`, `at ${scopeLabel}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Manajemen Pesanan', 'Order Management')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {dashboard
              ? tr(`${formatNumber(dashboard.totalOrders)} pesanan pada ${rangeText}`, `${formatNumber(dashboard.totalOrders)} orders in ${rangeText}`)
              : rangeText}{' '}
            · {tr(`${dashboard?.activeOrders ?? 0} aktif`, `${dashboard?.activeOrders ?? 0} active`)} {scopeSuffix}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
          <Button variant="outline" className="w-full justify-center whitespace-nowrap sm:w-auto sm:shrink-0" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
            {tr('Ekspor CSV', 'Export CSV')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8 xl:gap-0 xl:overflow-hidden xl:rounded-[22px] xl:border xl:border-line xl:bg-surface xl:shadow-card">
        {PIPELINE_ORDER.map((stage, index) => (
          <div
            key={stage}
            className={
              index === 0
                ? 'min-w-0 rounded-[16px] border border-line bg-surface px-3.5 py-3 shadow-float xl:rounded-none xl:border-0 xl:px-4 xl:py-4 xl:shadow-none'
                : 'min-w-0 rounded-[16px] border border-line bg-surface px-3.5 py-3 shadow-float xl:rounded-none xl:border-0 xl:border-l xl:border-line xl:px-4 xl:py-4 xl:shadow-none'
            }
          >
            <p className="truncate text-[9px] font-semibold tracking-[0.07em] text-muted uppercase">{stageLabel(stage, locale)}</p>
            <p className={`numeric mt-1.5 text-[19px] leading-7 font-semibold tracking-[-0.03em] ${stage === 'Completed' ? 'text-forest-600' : 'text-ink'}`}>
              {pipeline[stage]}
            </p>
          </div>
        ))}
      </div>

      <div
        className="grid grid-cols-1 gap-2 rounded-[18px] border border-line bg-surface p-2 shadow-card sm:grid-cols-3"
        role="tablist"
        aria-label={tr('Filter pesanan', 'Order filter')}
      >
        {tabs.map((tab) => {
          const active = filter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.value)}
              className={cn(
                'flex h-11 items-center justify-center gap-2 rounded-[12px] px-4 text-[12.5px] font-semibold transition-colors',
                active
                  ? 'bg-forest-800 text-white shadow-[0_4px_12px_rgba(13,53,33,0.22)]'
                  : 'text-ink-2 hover:bg-tint-2',
              )}
            >
              {tab.label}
              <span
                className={cn(
                  'numeric rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                  active ? 'bg-white/15 text-mint' : 'bg-chip text-muted',
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="p-5 sm:p-6">
        {filter === 'in-process' ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <p className="text-[11.5px] font-semibold text-ink">{tr('Status produksi', 'Production status')}</p>
            <Select
              aria-label={tr('Pilih tahap produksi', 'Choose production stage')}
              value={stageFilter}
              onChange={(event) => setStageFilter(event.target.value as StageFilter)}
              className="h-9 w-full rounded-full bg-surface pr-8 pl-3.5 text-[11.5px] font-semibold sm:w-[210px]"
            >
              {PROCESS_STAGES.map((option) => (
                <option key={option.value} value={option.value}>
                  {tr(option.labelId, option.labelEn)}
                </option>
              ))}
            </Select>
          </div>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title={
              stageFilter !== 'all'
                ? tr(`Tidak ada pesanan pada tahap ${stageFilterLabel}`, `No orders at the ${stageFilterLabel} stage`)
                : filter === 'in-process'
                  ? tr('Tidak ada pesanan dalam proses', 'No orders in process')
                  : filter === 'completed'
                    ? tr('Belum ada pesanan selesai', 'No completed orders yet')
                    : tr(`Belum ada pesanan pada ${rangeText}`, `No orders in ${rangeText}`)
            }
            description={
              hasActiveFilter
                ? tr(
                  'Pilih tab atau tahap lain, atau tampilkan semua pesanan kembali.',
                  'Pick another tab or stage, or show all orders again.',
                )
                : tr(
                  'Pilih tanggal lain di filter atau ubah cakupan cabang di bilah atas.',
                  'Pick another date range in the filter or switch the branch scope in the topbar.',
                )
            }
            primaryAction={
              hasActiveFilter ? (
                <Button variant="outline" onClick={clearFilters}>
                  {tr('Hapus filter', 'Clear filters')}
                </Button>
              ) : undefined
            }
            className="py-14"
          />
        ) : (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <SortableHeader label={tr('Pesanan', 'Order')} column="createdAt" sort={sort} onSort={toggleSort} />
                  <SortableHeader label={tr('Pelanggan', 'Customer')} column="customerName" sort={sort} onSort={toggleSort} />
                  <Th>{tr('Cabang', 'Branch')}</Th>
                  <Th>{tr('Layanan', 'Services')}</Th>
                  <Th>{tr('Qty', 'Qty')}</Th>
                  <SortableHeader label={tr('Nominal', 'Amount')} column="total" sort={sort} onSort={toggleSort} align="right" />
                  <Th>{tr('Pembayaran', 'Payment')}</Th>
                  <Th>{tr('Status', 'Status')}</Th>
                  <Th align="right">{tr('Aksi', 'Action')}</Th>
                </tr>
              </thead>
              <tbody>
                {visible.map((order) => (
                  <tr key={order.id} className="transition hover:bg-tint-2/60">
                    <Td className="whitespace-nowrap">
                      <Link
                        to="/owner/orders/$orderId"
                        params={{ orderId: order.id }}
                        className="numeric font-semibold text-ink hover:text-forest-600"
                      >
                        #{order.id}
                      </Link>
                      <p className="mt-0.5 text-[10.5px] text-muted">{formatTime(order.createdAt)} WIB</p>
                    </Td>
                    <Td className="font-semibold whitespace-nowrap text-ink">{order.customerName}</Td>
                    <Td className="whitespace-nowrap text-muted">{branchName(order.branchCode).replace('Atasi ', '')}</Td>
                    <Td className="max-w-[220px] text-ink-2">
                      <span className="line-clamp-1">{order.items.map((item) => item.name).join(', ')}</span>
                    </Td>
                    <Td className="numeric whitespace-nowrap text-muted">{qtySummary(order.items)}</Td>
                    <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">
                      {formatIDR(order.total)}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {order.paymentStatus === 'Paid' ? (
                        <span className="text-muted">
                          {paymentMethodLabel(order.paymentMethod, locale)} · {paymentStatusLabel('Paid', locale)}
                        </span>
                      ) : (
                        <span className="font-medium text-danger-ink">{paymentStatusLabel('Unpaid', locale)}</span>
                      )}
                    </Td>
                    <Td>
                      <StagePill stage={order.paymentStatus === 'Unpaid' ? 'Awaiting payment' : order.stage} />
                    </Td>
                    <Td align="right">
                      <Link
                        to="/owner/orders/$orderId"
                        params={{ orderId: order.id }}
                        className="text-[11.5px] font-semibold text-forest-600 hover:underline"
                      >
                        {tr('Lihat', 'View')}
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
              <p className="text-[10.5px] text-muted">
                {tr(
                  `Menampilkan ${rangeStart}–${rangeEnd} dari ${formatNumber(filtered.length)} pesanan · Halaman ${currentPage} dari ${pages}`,
                  `Showing ${rangeStart}–${rangeEnd} of ${formatNumber(filtered.length)} orders · Page ${currentPage} of ${pages}`,
                )}
              </p>
              <Pagination page={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
