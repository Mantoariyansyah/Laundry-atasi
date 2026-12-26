import { formatDateRangeLabel, isDateInRange } from '@/lib/date-range';
import { useMemo, useState } from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Eye, Users } from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  PaymentStatusPill,
  Pill,
  Skeleton,
  StagePill,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  TierPill,
  pageCount,
} from '@/components/ui';
import { BranchScopeTag } from '@/features/owner/components/OwnerTabs';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useResetPage } from '@/hooks/useResetPage';
import { useToast } from '@/hooks/useToast';
import { membershipTierLabel, paymentMethodLabel, paymentStatusLabel, stageLabel } from '@/i18n/domain-labels';
import { useI18n } from '@/i18n/useI18n';
import {
  formatDateShort,
  formatDecimal,
  formatIDR,
  formatJt,
  formatNumber,
  formatQty,
  formatTime,
} from '@/lib/format';
import { qtySummary } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import { ownerApi } from '@/services/owner.service';
import type { Branch, Order } from '@/types/domain';

export const Route = createFileRoute('/owner/branches')({
  component: OwnerBranchesPage,
});

const PAGE_SIZE = 8;

function OwnerBranchesPage() {
  const { tr, locale } = useI18n();
  const toast = useToast();
  const now = useClock();
  const { scope, setScope, branches: scopeBranches } = useBranchScope();
  const { from, to, maxDate } = useDateRangeScope();
  const rangeText = formatDateRangeLabel(from, to, locale);
  const isCurrentMonth = to === maxDate;

  const { data: branchList = [], isPending, isError, refetch } = useQuery({
    queryKey: ['branches'],
    queryFn: catalogApi.branches,
  });
  const {
    data: orders = [],
    isPending: ordersPending,
    isError: ordersError,
    refetch: refetchOrders,
  } = useQuery({ queryKey: ['orders'], queryFn: catalogApi.orders });
  const { data: customers = [] } = useQuery({ queryKey: ['customers'], queryFn: catalogApi.customers });
  const { data: dashboard } = useQuery({
    queryKey: ['owner-dashboard', scope, from, to],
    queryFn: () => ownerApi.dashboard(scope, from, to),
  });
  const { data: finance } = useQuery({
    queryKey: ['owner-finance', 'ALL', from, to],
    queryFn: () => ownerApi.finance('ALL', from, to),
  });

  const allBranches = branchList.length > 0 ? branchList : scopeBranches;
  const scopedBranch = scope === 'ALL' ? null : (allBranches.find((branch) => branch.code === scope) ?? null);
  const scopeKey = scopedBranch ? scopedBranch.code : 'ALL';

  const [managedOrder, setManagedOrder] = useState<Order | null>(null);
  const [page, setPage] = useResetPage(`${scopeKey}|${from}_${to}`);

  const summary = useMemo(() => {
    const list = scopedBranch ? [scopedBranch] : allBranches;
    return {
      customers: dashboard?.totalCustomers ?? list.reduce((sum, branch) => sum + branch.customers, 0),
      completed: dashboard?.completedOrders ?? list.reduce((sum, branch) => sum + branch.completedOrders, 0),
      active: dashboard?.activeOrders ?? list.reduce((sum, branch) => sum + branch.activeOrders, 0),
      orders: dashboard?.totalOrders ?? list.reduce((sum, branch) => sum + branch.orders, 0),
      revenue: dashboard?.totalRevenueJt ?? list.reduce((sum, branch) => sum + branch.revenueJt, 0),
      growth: dashboard?.revenueGrowthPct ?? 11.5,
    };
  }, [allBranches, scopedBranch, dashboard]);

  const financeByCode = useMemo(
    () => new Map((finance?.branchRows ?? []).map((row) => [row.code, row])),
    [finance],
  );

  const customerById = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers]);

  // Customers of the selected branch come from its transaction records (newest first).
  const branchOrders = useMemo(() => {
    if (!scopedBranch) return [];
    return orders
      .filter((order) => order.branchCode === scopedBranch.code && isDateInRange(order.createdAt, from, to))
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [orders, scopedBranch, from, to]);

  const totalPages = pageCount(branchOrders.length, PAGE_SIZE);
  const currentPage = Math.min(page, totalPages);
  const rows = branchOrders.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const managedCustomer = managedOrder?.customerId ? (customerById.get(managedOrder.customerId) ?? null) : null;

  if (isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-80" />
        <Skeleton className="h-[112px] rounded-[22px]" />
        <Skeleton className="h-[560px] rounded-[22px]" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        title={tr('Kami tidak dapat memuat jaringan cabang', 'We couldn’t load the branch network')}
        description={tr('Daftar cabang tidak merespons. Tidak ada yang berubah — coba lagi.', 'The branch list didn’t respond. Nothing was changed — try again.')}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  const manageBranch = (branch: Branch) => {
    setScope(branch.code);
    toast.info(
      tr(`Cakupan diatur ke ${branch.name}`, `Scope set to ${branch.name}`),
      tr(
        'Tabel menampilkan pelanggan dan pembayaran cabang ini. Kembali ke semua cabang kapan saja.',
        'The table now shows this branch’s customers and payments. Switch back to all branches any time.',
      ),
    );
  };

  const cards = [
    {
      label: tr('Total customer', 'Total customers'),
      value: formatNumber(summary.customers),
      hint: scopedBranch
        ? tr(`${scopedBranch.code} · ${scopedBranch.city}`, `${scopedBranch.code} · ${scopedBranch.city}`)
        : tr(`Di ${allBranches.length} cabang`, `Across ${allBranches.length} branches`),
      tone: 'text-forest-600',
    },
    {
      label: tr('Selesai', 'Completed'),
      value: formatNumber(summary.completed),
      hint: tr(`dari ${formatNumber(summary.orders)} pesanan`, `of ${formatNumber(summary.orders)} orders`),
      tone: 'text-forest-600',
    },
    {
      label: tr(`Pendapatan · ${rangeText}`, `Revenue · ${rangeText}`),
      value: formatJt(summary.revenue),
      hint: tr(`+${formatDecimal(summary.growth)}% vs periode sebelumnya`, `+${formatDecimal(summary.growth)}% vs previous period`),
      tone: 'text-forest-600',
    },
    {
      label: tr('Dalam proses', 'In process'),
      value: formatNumber(summary.active),
      hint: tr('Pesanan sedang dikerjakan', 'Orders being worked on'),
      tone: 'text-muted',
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Manajemen Cabang', 'Branch Management')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {scopedBranch
              ? tr(
                `${rangeText} · ${scopedBranch.name} · ${scopedBranch.city} · Pelanggan dan pembayaran cabang`,
                `${rangeText} · ${scopedBranch.name} · ${scopedBranch.city} · Branch customers and payments`,
              )
              : tr(`${rangeText} · ${allBranches.length} outlet · Satu tampilan owner terpusat`, `${rangeText} · ${allBranches.length} outlets · One centralized owner view`)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-0 xl:overflow-hidden xl:rounded-[22px] xl:border xl:border-line xl:bg-surface xl:shadow-card">
        {cards.map((item, index) => (
          <div
            key={item.label}
            className={
              index === 0
                ? 'min-w-0 rounded-[18px] border border-line bg-surface px-4 py-3.5 shadow-float xl:rounded-none xl:border-0 xl:px-5 xl:py-4 xl:shadow-none'
                : 'min-w-0 rounded-[18px] border border-line bg-surface px-4 py-3.5 shadow-float xl:rounded-none xl:border-0 xl:border-l xl:border-line xl:px-5 xl:py-4 xl:shadow-none'
            }
          >
            <p className="truncate text-[11px] leading-4 font-medium text-muted">{item.label}</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-[21px] leading-7 font-semibold tracking-[-0.03em] whitespace-nowrap text-ink xl:text-[22px]">{item.value}</p>
              <p className={`text-[10.5px] leading-4 font-semibold ${item.tone} xl:font-medium xl:text-muted`}>{item.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <Card className="p-5 sm:p-6">
        {scopedBranch ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <h2 className="section-title">{tr(`Pelanggan ${scopedBranch.name}`, `${scopedBranch.name} customers`)}</h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {tr(
                    'Data pelanggan dari transaksi cabang ini · klik Kelola untuk detail pelanggan dan pembayarannya.',
                    'Customers from this branch’s transactions · click Manage for customer and payment details.',
                  )}
                </p>
              </div>
              <p className="text-[11.5px] text-muted">{tr(`Diperbarui ${formatTime(now)} WIB`, `Updated ${formatTime(now)} WIB`)}</p>
            </div>

            {ordersPending ? (
              <div className="mt-4">
                <TableSkeleton rows={6} cols={7} />
              </div>
            ) : ordersError ? (
              <ErrorState
                className="mt-4"
                title={tr('Data pelanggan cabang tidak dapat dimuat', 'We couldn’t load branch customers')}
                description={tr('Daftar pesanan tidak merespons. Tidak ada yang berubah — coba lagi.', 'The order list didn’t respond. Nothing was changed — try again.')}
                onRetry={() => void refetchOrders()}
              />
            ) : rows.length === 0 ? (
              <EmptyState
                className="mt-4 py-10"
                icon={<Users className="h-6 w-6" />}
                title={tr(`Belum ada transaksi pelanggan di ${scopedBranch.name} pada ${rangeText}`, `No customer transactions at ${scopedBranch.name} in ${rangeText} yet`)}
                description={tr('Pilih tanggal lain atau tunggu transaksi baru dari kasir cabang ini.', 'Pick another date range or wait for new tickets from this branch’s till.')}
              />
            ) : (
              <>
                <TableWrap className="mt-4">
                  <thead>
                    <tr>
                      <Th>{tr('Pelanggan', 'Customer')}</Th>
                      <Th>{tr('Pesanan', 'Order')}</Th>
                      <Th>{tr('Layanan', 'Services')}</Th>
                      <Th>{tr('Tanggal', 'Date')}</Th>
                      <Th>{tr('Pembayaran', 'Payment')}</Th>
                      <Th align="right">{tr('Total', 'Total')}</Th>
                      <Th align="right">{tr('Aksi', 'Action')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((order) => {
                      const customer = order.customerId ? (customerById.get(order.customerId) ?? null) : null;
                      return (
                        <tr key={order.id} className="transition hover:bg-tint-2/60">
                          <Td>
                            <div className="flex items-center gap-2.5">
                              <Avatar name={order.customerName} size="sm" />
                              <div className="min-w-0">
                                <p className="text-[12.5px] font-semibold whitespace-nowrap text-ink">{order.customerName}</p>
                                <p className="mt-0.5 text-[10.5px] whitespace-nowrap text-muted">
                                  {order.customerTier === 'Non-member'
                                    ? tr('Pelanggan walk-in', 'Walk-in customer')
                                    : membershipTierLabel(order.customerTier, locale)}
                                  {customer?.memberId ? ` · ${customer.memberId}` : ''}
                                </p>
                              </div>
                            </div>
                          </Td>
                          <Td>
                            <p className="font-semibold whitespace-nowrap text-ink">#{order.id}</p>
                            <p className="mt-0.5 text-[10.5px] whitespace-nowrap text-muted">{formatTime(order.createdAt)} WIB</p>
                          </Td>
                          <Td>
                            <p className="max-w-[200px] truncate text-[12px] font-medium text-ink">
                              {order.items.map((item) => item.name).join(', ')}
                            </p>
                            <p className="mt-0.5 text-[10.5px] whitespace-nowrap text-muted">{qtySummary(order.items)}</p>
                          </Td>
                          <Td className="whitespace-nowrap">
                            <p className="text-[12px] font-medium text-ink">{formatDateShort(order.createdAt)}</p>
                            <p className="mt-0.5 text-[10.5px] text-muted">{stageLabel(order.stage, locale)}</p>
                          </Td>
                          <Td className="whitespace-nowrap">
                            <Pill tone={order.paymentMethod === 'Cash' ? 'neutral' : 'forest'}>
                              {paymentMethodLabel(order.paymentMethod, locale)}
                            </Pill>
                            <p className="mt-1 text-[10.5px] text-muted">{paymentStatusLabel(order.paymentStatus, locale)}</p>
                          </Td>
                          <Td align="right" className="numeric text-[12px] font-semibold whitespace-nowrap text-ink">
                            {formatIDR(order.total)}
                          </Td>
                          <Td align="right" className="whitespace-nowrap">
                            <Button
                              variant="outline"
                              size="sm"
                              icon={<Eye className="h-3.5 w-3.5" />}
                              className="h-8 px-3 text-[11px]"
                              onClick={() => setManagedOrder(order)}
                              aria-label={tr(`Kelola pelanggan ${order.customerName}`, `Manage customer ${order.customerName}`)}
                            >
                              {tr('Kelola', 'Manage')}
                            </Button>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </TableWrap>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5 text-[10.5px] text-muted">
                  <span>
                    {tr(
                      `Menampilkan ${rows.length} dari ${branchOrders.length} transaksi pelanggan`,
                      `Showing ${rows.length} of ${branchOrders.length} customer transactions`,
                    )}
                  </span>
                  <Pagination page={currentPage} total={branchOrders.length} pageSize={PAGE_SIZE} onChange={setPage} />
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <h2 className="section-title">{tr('Semua cabang', 'All branches')}</h2>
              <p className="text-[11.5px] text-muted">{tr(`Ringkasan jaringan · ${rangeText}`, `Network overview · ${rangeText}`)}</p>
            </div>
            <TableWrap className="mt-4">
              <thead>
                <tr>
                  <Th>{tr('Cabang', 'Branch')}</Th>
                  <Th>{tr('Manajer', 'Manager')}</Th>
                  <Th align="right">{tr('Pelanggan', 'Customers')}</Th>
                  <Th align="right">{tr('Dalam proses', 'In process')}</Th>
                  <Th align="right">{tr('Selesai', 'Completed')}</Th>
                  <Th align="right">{tr(`Pendapatan · ${rangeText}`, `Revenue · ${rangeText}`)}</Th>
                  <Th>{tr('Status', 'Status')}</Th>
                  <Th align="right">{tr('Aksi', 'Action')}</Th>
                </tr>
              </thead>
              <tbody>
                {allBranches.map((branch) => {
                  const financeRow = financeByCode.get(branch.code);
                  const branchOrderCount = financeRow?.orders ?? branch.orders;
                  return (
                    <tr key={branch.code} className="transition hover:bg-tint-2/60">
                      <Td>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-[8px] bg-chip text-[9px] font-bold tracking-[0.04em] text-muted">
                            {branch.code}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-ink">{branch.name}</p>
                            <p className="mt-0.5 truncate text-[10.5px] text-muted">{branch.city}</p>
                          </div>
                        </div>
                      </Td>
                      <Td className="whitespace-nowrap text-ink-2">{branch.manager}</Td>
                      <Td align="right" className="numeric text-ink-2">
                        {formatNumber(branch.customers)}
                      </Td>
                      <Td align="right" className="numeric text-ink-2">
                        {formatNumber(isCurrentMonth ? branch.activeOrders : 0)}
                      </Td>
                      <Td align="right" className="numeric text-ink-2">
                        {formatNumber(isCurrentMonth ? Math.max(0, branchOrderCount - branch.activeOrders) : branchOrderCount)}
                      </Td>
                      <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">
                        {formatJt(financeRow?.revenueJt ?? branch.revenueJt)}
                      </Td>
                      <Td>
                        <Pill tone="success">{branch.status === 'Open' ? tr('Buka', 'Open') : branch.status}</Pill>
                      </Td>
                      <Td align="right" className="whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<Eye className="h-3.5 w-3.5" />}
                          className="h-8 px-3 text-[11px]"
                          onClick={() => manageBranch(branch)}
                          aria-label={tr(`Kelola cabang ${branch.name}`, `Manage branch ${branch.name}`)}
                        >
                          {tr('Kelola', 'Manage')}
                        </Button>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-[10.5px] text-muted">
              <span>
                {tr(`Menampilkan ${allBranches.length} dari ${allBranches.length} cabang`, `Showing ${allBranches.length} of ${allBranches.length} branches`)}
              </span>
              <span>{tr(`${rangeText} · Diperbarui ${formatTime(now)} WIB`, `${rangeText} · Updated ${formatTime(now)} WIB`)}</span>
            </div>
          </>
        )}
      </Card>

      <Modal
        open={managedOrder !== null}
        onClose={() => setManagedOrder(null)}
        title={managedOrder ? managedOrder.customerName : tr('Pelanggan', 'Customer')}
        description={
          managedOrder
            ? `#${managedOrder.id} · ${allBranches.find((branch) => branch.code === managedOrder.branchCode)?.name ?? managedOrder.branchCode}`
            : undefined
        }
        size="lg"
        footer={
          managedOrder ? (
            <>
              <Button variant="secondary" onClick={() => setManagedOrder(null)}>
                {tr('Tutup', 'Close')}
              </Button>
              <Link to="/owner/orders/$orderId" params={{ orderId: managedOrder.id }}>
                <Button icon={<ArrowRight className="h-4 w-4" />}>{tr('Buka pesanan', 'Open order')}</Button>
              </Link>
            </>
          ) : null
        }
      >
        {managedOrder ? (
          <div className="space-y-4">
            <section className="rounded-[18px] border border-line bg-[#fafbfa] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={managedOrder.customerName} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[14px] font-semibold text-ink">{managedOrder.customerName}</p>
                    <TierPill tier={managedOrder.customerTier} short />
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {managedOrder.customerPhone}
                    {managedCustomer?.memberId ? ` · ${managedCustomer.memberId}` : ''}
                  </p>
                </div>
              </div>
              <dl className="mt-4 grid gap-2.5 text-[11.5px] sm:grid-cols-2">
                <div>
                  <dt className="text-muted">Email</dt>
                  <dd className="mt-0.5 truncate font-medium text-ink">{managedCustomer?.email || '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted">{tr('Cabang asal', 'Home branch')}</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {allBranches.find((branch) => branch.code === (managedCustomer?.branchCode ?? managedOrder.branchCode))?.name ??
                      managedOrder.branchCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{tr('Kunjungan', 'Visits')}</dt>
                  <dd className="mt-0.5 numeric font-medium text-ink">{managedCustomer ? formatNumber(managedCustomer.visits) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted">{tr('Saldo dompet', 'Wallet balance')}</dt>
                  <dd className="mt-0.5 numeric font-medium text-ink">
                    {managedCustomer ? formatIDR(managedCustomer.walletBalance) : '—'}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[18px] border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold text-ink">{tr('Detail pembayaran', 'Payment details')}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <PaymentStatusPill status={managedOrder.paymentStatus} />
                  <StagePill stage={managedOrder.paymentStatus === 'Unpaid' ? 'Awaiting payment' : managedOrder.stage} />
                </div>
              </div>
              <div className="mt-3 divide-y divide-line">
                {managedOrder.items.map((item) => (
                  <div key={item.serviceId} className="flex items-center justify-between gap-3 py-2 text-[11.5px]">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{item.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {formatQty(item.qty, item.unit)} × {formatIDR(item.unitPrice)}
                      </p>
                    </div>
                    <p className="numeric shrink-0 font-semibold text-ink">{formatIDR(item.total)}</p>
                  </div>
                ))}
              </div>
              <dl className="mt-3 space-y-2 border-t border-line pt-3 text-[11.5px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Subtotal</dt>
                  <dd className="numeric font-medium text-ink">{formatIDR(managedOrder.subtotal)}</dd>
                </div>
                {managedOrder.discount > 0 ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">{tr('Diskon', 'Discount')}</dt>
                    <dd className="numeric font-medium text-ink">−{formatIDR(managedOrder.discount)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-[12.5px] font-semibold text-ink">{tr('Total', 'Total')}</dt>
                  <dd className="numeric text-[13px] font-semibold text-ink">{formatIDR(managedOrder.total)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{tr('Metode', 'Method')}</dt>
                  <dd className="font-medium text-ink">{paymentMethodLabel(managedOrder.paymentMethod, locale)}</dd>
                </div>
                {managedOrder.cashReceived !== null ? (
                  <>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{tr('Tunai diterima', 'Cash received')}</dt>
                      <dd className="numeric font-medium text-ink">{formatIDR(managedOrder.cashReceived)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">{tr('Kembalian', 'Change')}</dt>
                      <dd className="numeric font-medium text-forest-600">{formatIDR(managedOrder.change ?? 0)}</dd>
                    </div>
                  </>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{tr('Waktu transaksi', 'Transaction time')}</dt>
                  <dd className="text-right font-medium text-ink">
                    {formatDateShort(managedOrder.createdAt)} · {formatTime(managedOrder.createdAt)} WIB
                  </dd>
                </div>
                {managedOrder.paidAt ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">{tr('Waktu bayar', 'Paid at')}</dt>
                    <dd className="text-right font-medium text-ink">
                      {formatDateShort(managedOrder.paidAt)} · {formatTime(managedOrder.paidAt)} WIB
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{tr('Kasir', 'Cashier')}</dt>
                  <dd className="font-medium text-ink">{managedOrder.cashier}</dd>
                </div>
                {managedOrder.cashback > 0 ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Cashback</dt>
                    <dd className="numeric font-medium text-forest-600">+{formatIDR(managedOrder.cashback)}</dd>
                  </div>
                ) : null}
              </dl>
            </section>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
