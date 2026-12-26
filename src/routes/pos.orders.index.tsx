import { useMemo, useState } from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Eye, SearchX } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FilterPills,
  Pagination,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
  pageCount,
} from '@/components/ui';
import { OrderStageMenu } from '@/features/pos/components/OrderStageMenu';
import { POS_STAGES, posStageLabel, posStageOf, type PosStage } from '@/features/pos/pos-stages';
import { useResetPage } from '@/hooks/useResetPage';
import { useSession } from '@/hooks/useSession';
import { useI18n } from '@/i18n/useI18n';
import { membershipTierLabel, paymentMethodLabel } from '@/i18n/domain-labels';
import { formatIDR, formatTime } from '@/lib/format';
import { qtySummary } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import type { Order } from '@/types/domain';

export const Route = createFileRoute('/pos/orders/')({
  component: PosOrdersPage,
});

type OrderFilter = 'all' | PosStage;
const PAGE_SIZE = 8;

function matchesFilter(order: Order, filter: OrderFilter): boolean {
  return filter === 'all' || posStageOf(order.stage) === filter;
}

function PosOrdersPage() {
  const branchCode = useSession()?.branchCode ?? 'KMG';
  const { tr, locale } = useI18n();
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [page, setPage] = useResetPage(filter);

  const { data: orders = [], isPending, isError, refetch } = useQuery({ queryKey: ['orders'], queryFn: catalogApi.orders });

  const branchOrders = useMemo(
    () =>
      orders
        .filter((order) => order.branchCode === branchCode)
        .slice()
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [orders, branchCode],
  );

  const counts = useMemo(() => {
    const result: Record<OrderFilter, number> = {
      all: branchOrders.length,
      'In Process': 0,
      Washing: 0,
      Ironing: 0,
      Packing: 0,
      'Picked up': 0,
      Completed: 0,
    };
    for (const order of branchOrders) result[posStageOf(order.stage)] += 1;
    return result;
  }, [branchOrders]);

  const filtered = useMemo(() => branchOrders.filter((order) => matchesFilter(order, filter)), [branchOrders, filter]);

  const totalPages = pageCount(filtered.length, PAGE_SIZE);
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasActiveFilters = filter !== 'all';

  const filterItems: { value: OrderFilter; label: string; count: number }[] = [
    { value: 'all', label: tr('Semua Pesanan', 'All Orders'), count: counts.all },
    ...POS_STAGES.map((stage) => ({
      value: stage as OrderFilter,
      label: posStageLabel(stage, locale),
      count: counts[stage],
    })),
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">{tr('Daftar pesanan', 'Order List')}</h1>
        <p className="mt-1 text-[12px] leading-5 text-muted">
          {tr(
            `Pesanan pelanggan di cabang ${branchCode} · Klik status untuk melanjutkan tahap.`,
            `Customer orders at branch ${branchCode} · Click a status to advance the stage.`,
          )}
        </p>
      </div>

      <div className="min-w-0 overflow-x-auto pb-1 [&>*]:w-max [&>*]:flex-nowrap">
        <FilterPills value={filter} onChange={setFilter} items={filterItems} />
      </div>

      <Card className="p-4 sm:p-5">
        {isPending ? (
          <TableSkeleton rows={8} cols={8} />
        ) : isError ? (
          <ErrorState
            title={tr('Daftar pesanan tidak dapat dimuat', 'We couldn’t load the order list')}
            description={tr(
              'Pesanan Anda aman — tidak ada tagihan atau perubahan. Periksa koneksi lalu coba lagi.',
              'Your orders are safe — nothing was charged or changed. Check your connection and try again.',
            )}
            onRetry={() => void refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<SearchX className="h-6 w-6" />}
            title={
              hasActiveFilters
                ? tr(`Belum ada pesanan di tahap ${posStageLabel(filter, locale)}`, `No orders at the ${posStageLabel(filter, locale)} stage yet`)
                : tr('Belum ada pesanan', 'No orders yet')
            }
            description={
              hasActiveFilters
                ? tr(
                    'Pilih tahap lain atau tampilkan semua pesanan. Pindahkan tahap lewat tombol status di tabel.',
                    'Pick another stage or show all orders. Move a ticket by clicking its status pill in the table.',
                  )
                : tr('Mulai transaksi baru untuk membuat pesanan pertama.', 'Start a new transaction to create the first order.')
            }
            primaryAction={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={() => setFilter('all')}>
                  {tr('Lihat semua pesanan', 'View all orders')}
                </Button>
              ) : undefined
            }
            className="py-10"
          />
        ) : (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <Th>{tr('Pesanan', 'Order')}</Th>
                  <Th>{tr('Pelanggan', 'Customer')}</Th>
                  <Th>{tr('Layanan', 'Services')}</Th>
                  <Th align="right">{tr('Jml', 'Qty')}</Th>
                  <Th align="right">{tr('Nominal', 'Amount')}</Th>
                  <Th>{tr('Pembayaran', 'Payment')}</Th>
                  <Th>{tr('Status', 'Status')}</Th>
                  <Th align="right">{tr('Aksi', 'Action')}</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => {
                  const primary = order.items[0];
                  return (
                    <tr key={order.id} className="transition hover:bg-tint-2/50">
                      <Td>
                        <Link
                          to="/pos/orders/$orderId"
                          params={{ orderId: order.id }}
                          className="font-semibold text-ink hover:text-forest-600"
                        >
                          #{order.id}
                        </Link>
                        <p className="mt-0.5 text-[10.5px] whitespace-nowrap text-muted">{formatTime(order.createdAt)} WIB</p>
                      </Td>
                      <Td>
                        <p className="text-[12px] font-semibold whitespace-nowrap text-ink">{order.customerName}</p>
                        <p className="mt-0.5 text-[10.5px] whitespace-nowrap text-muted">
                          {order.customerTier === 'Non-member'
                            ? tr('Pelanggan walk-in', 'Walk-in customer')
                            : membershipTierLabel(order.customerTier, locale)}
                        </p>
                      </Td>
                      <Td>
                        <p className="max-w-[200px] truncate text-[12px] font-medium text-ink">
                          {order.items.map((item) => item.name).join(', ')}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-muted">
                          {primary?.category ?? ''}
                          {order.items.length > 1 ? ` · +${order.items.length - 1} ${tr('lainnya', 'more')}` : ''}
                        </p>
                      </Td>
                      <Td align="right" className="numeric text-[11.5px] whitespace-nowrap text-ink-2">
                        {qtySummary(order.items)}
                      </Td>
                      <Td align="right" className="numeric text-[12px] font-semibold whitespace-nowrap text-ink">
                        {formatIDR(order.total)}
                      </Td>
                      <Td className="text-[11.5px] whitespace-nowrap text-muted">
                        {paymentMethodLabel(order.paymentMethod, locale)}
                      </Td>
                      <Td className="whitespace-nowrap">
                        <OrderStageMenu order={order} />
                      </Td>
                      <Td align="right" className="whitespace-nowrap">
                        <Link to="/pos/orders/$orderId" params={{ orderId: order.id }} aria-label={tr(`Lihat detail pesanan #${order.id}`, `View order #${order.id} details`)}>
                          <Button variant="outline" size="sm" icon={<Eye className="h-3.5 w-3.5" />} className="h-8 px-3 text-[11px]">
                            {tr('Detail', 'Detail')}
                          </Button>
                        </Link>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10.5px] text-muted">
                {tr(`Menampilkan ${rows.length} dari ${filtered.length} pesanan`, `Showing ${rows.length} of ${filtered.length} orders`)}
                {hasActiveFilters ? tr(' pada tahap ini', ' at this stage') : ''}
              </p>
              <Pagination page={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
