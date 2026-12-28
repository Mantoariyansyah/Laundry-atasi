import { useMemo, useState } from 'react';
import { Link, createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ClipboardList, Printer, ReceiptText, SearchX, Users, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Pagination,
  Pill,
  SearchInput,
  TableSkeleton,
  Td,
  Th,
  pageCount,
} from '@/components/ui';
import { ReceiptPaper } from '@/features/pos/components/ReceiptPaper';
import { useResetPage } from '@/hooks/useResetPage';
import { useSession } from '@/hooks/useSession';
import { useI18n } from '@/i18n/useI18n';
import { membershipTierLabel, paymentMethodLabel } from '@/i18n/domain-labels';
import { todayDateInput } from '@/lib/clock';
import { formatDateLong, formatDateShort, formatIDR, formatNumber, formatTime } from '@/lib/format';
import { qtySummary } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import type { Order } from '@/types/domain';

export const Route = createFileRoute('/pos/customers')({
  component: PosCustomersPage,
});

const PAGE_SIZE = 8;

/** yyyy-mm-dd when the ticket finished its laundry process, otherwise null. */
function completedDateKey(order: Order): string | null {
  if (order.stage !== 'Completed') return null;
  return (order.completedAt ?? order.createdAt).slice(0, 10);
}

function completedStamp(order: Order): string {
  return order.completedAt ?? order.createdAt;
}

function StatCard({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  tone: 'forest' | 'info';
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[20px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <span
          className={
            tone === 'info'
              ? 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-info-bg text-info-ink'
              : 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-tint text-forest-600'
          }
        >
          {icon}
        </span>
        <p className="min-w-0 text-[11px] leading-4 font-medium text-muted">{label}</p>
      </div>
      <p className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] whitespace-nowrap text-ink">{value}</p>
      <p className="truncate text-[10.5px] leading-4 text-muted">{hint}</p>
    </div>
  );
}

function PosCustomersPage() {
  const branchCode = useSession()?.branchCode ?? 'KMG';
  const { tr, locale } = useI18n();
  const today = todayDateInput();
  const [date, setDate] = useState(today);
  const [search, setSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [page, setPage] = useResetPage(`${date}|${search}`);
  const isToday = date === today;

  const { data: orders = [], isPending, isError, refetch } = useQuery({ queryKey: ['orders'], queryFn: catalogApi.orders });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });

  // Customers who finished the laundry process on the selected date.
  const completedOnDate = useMemo(
    () =>
      orders
        .filter((order) => order.branchCode === branchCode && completedDateKey(order) === date)
        .slice()
        .sort((a, b) => (completedStamp(a) < completedStamp(b) ? 1 : -1)),
    [orders, date, branchCode],
  );

  const stats = useMemo(() => {
    const unique = new Set(completedOnDate.map((order) => order.customerId ?? `walkin:${order.customerName}`));
    const revenue = completedOnDate.reduce((sum, order) => sum + order.total, 0);
    return { customers: unique.size, tickets: completedOnDate.length, revenue };
  }, [completedOnDate]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return completedOnDate;
    const digits = needle.replace(/\D/g, '');
    return completedOnDate.filter(
      (order) =>
        order.customerName.toLowerCase().includes(needle) ||
        order.id.toLowerCase().includes(needle) ||
        (digits.length >= 3 && order.customerPhone.replace(/\D/g, '').includes(digits)),
    );
  }, [completedOnDate, search]);

  const totalPages = pageCount(filtered.length, PAGE_SIZE);
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const dateLong = formatDateLong(date);
  const dateShort = formatDateShort(date);
  const branchForReceipt = receiptOrder
    ? (branches.find((branch) => branch.code === receiptOrder.branchCode) ?? branches[0])
    : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="page-title">{tr('Pelanggan', 'Customers')}</h1>
          <p className="mt-1 max-w-[620px] text-[12px] leading-5 text-muted">
            {tr(
              'Pelanggan yang telah menyelesaikan transaksi atau selesai proses laundry. Pilih tanggal untuk melihat siapa saja yang selesai pada hari itu.',
              'Customers who completed a transaction or finished their laundry. Pick a date to see who completed on that day.',
            )}
          </p>
        </div>
        <div className="flex items-end gap-2.5">
          <div>
            <label htmlFor="pos-customers-date" className="mb-1 block text-[10.5px] leading-4 font-medium text-muted">
              {tr('Tanggal selesai', 'Completed date')}
            </label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input
                id="pos-customers-date"
                type="date"
                value={date}
                max={today}
                onChange={(event) => setDate(event.target.value || today)}
                className="h-10 w-[170px] rounded-full pr-3 pl-9 text-[12px] font-semibold"
              />
            </div>
          </div>
          {!isToday ? (
            <Button variant="outline" onClick={() => setDate(today)}>
              {tr('Hari ini', 'Today')}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={<Users className="h-4 w-4" />}
          tone="forest"
          label={isToday ? tr('Total pelanggan selesai hari ini', 'Customers completed today') : tr('Total pelanggan selesai', 'Customers completed')}
          value={formatNumber(stats.customers)}
          hint={tr(`${formatNumber(stats.tickets)} transaksi selesai · ${dateShort}`, `${formatNumber(stats.tickets)} completed tickets · ${dateShort}`)}
        />
        <StatCard
          icon={<ClipboardList className="h-4 w-4" />}
          tone="info"
          label={tr('Transaksi selesai', 'Completed transactions')}
          value={formatNumber(stats.tickets)}
          hint={dateLong}
        />
        <StatCard
          icon={<Wallet className="h-4 w-4" />}
          tone="forest"
          label={tr('Total pembayaran', 'Total payments')}
          value={formatIDR(stats.revenue)}
          hint={tr('Seluruh metode pembayaran', 'All payment methods')}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h2 className="section-title">{tr('Pelanggan selesai', 'Completed customers')}</h2>
            <p className="mt-0.5 text-[11px] text-muted">
              {tr(`Selesai pada ${dateLong} · klik Struk untuk melihat rincian pembayaran.`, `Completed on ${dateLong} · click Receipt to see the payment details.`)}
            </p>
          </div>
          <div className="w-full sm:w-[290px]">
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tr('Cari nama, no. HP, atau ID pesanan…', 'Search name, phone, or order ID…')}
              aria-label={tr('Cari pelanggan selesai', 'Search completed customers')}
              wrapClassName="h-10"
            />
          </div>
        </div>

        {isPending ? (
          <div className="mt-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : isError ? (
          <ErrorState
            className="mt-4"
            title={tr('Data pelanggan tidak dapat dimuat', 'We couldn’t load the customers')}
            description={tr(
              'Daftar pesanan tidak merespons. Tidak ada data yang berubah — periksa koneksi lalu coba lagi.',
              'The order list didn’t respond. Nothing was changed — check your connection and try again.',
            )}
            onRetry={() => void refetch()}
          />
        ) : rows.length === 0 ? (
          search.trim() ? (
            <EmptyState
              className="mt-4 py-10"
              icon={<SearchX className="h-6 w-6" />}
              title={tr(`Tidak ada pelanggan yang cocok dengan “${search.trim()}”`, `No customers match “${search.trim()}”`)}
              description={tr('Coba kata kunci lain atau hapus pencarian.', 'Try another keyword or clear the search.')}
              primaryAction={
                <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                  {tr('Hapus pencarian', 'Clear search')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              className="mt-4 py-10"
              icon={<CalendarDays className="h-6 w-6" />}
              title={tr(`Belum ada pelanggan yang selesai pada ${dateShort}`, `No customers completed on ${dateShort}`)}
              description={tr(
                'Pilih tanggal lain, atau pindahkan pesanan ke tahap Selesai di Daftar Pesanan.',
                'Pick another date, or move an order to the Completed stage in the Order List.',
              )}
              primaryAction={
                <Link to="/pos/orders">
                  <Button variant="outline" size="sm">
                    {tr('Buka Daftar Pesanan', 'Open Order List')}
                  </Button>
                </Link>
              }
            />
          )
        ) : (
          <>
            <table className="mt-4 w-full table-fixed border-collapse text-left max-lg:block lg:[&_th]:whitespace-normal">
              <thead className="max-lg:sr-only">
                <tr>
                  <Th>{tr('Pelanggan', 'Customer')}</Th>
                  <Th>{tr('Pesanan', 'Order')}</Th>
                  <Th>{tr('Layanan', 'Services')}</Th>
                  <Th>{tr('Selesai', 'Completed')}</Th>
                  <Th>{tr('Pembayaran', 'Payment')}</Th>
                  <Th align="right">{tr('Total', 'Total')}</Th>
                  <Th align="right">{tr('Aksi', 'Action')}</Th>
                </tr>
              </thead>
              <tbody className="max-lg:grid max-lg:gap-3">
                {rows.map((order) => (
                  <tr key={order.id} className="transition hover:bg-tint-2/50 max-lg:grid max-lg:grid-cols-2 max-lg:rounded-xl max-lg:border max-lg:border-line max-lg:p-3 [&>td]:wrap-anywhere max-lg:[&>td]:border-0 max-lg:[&>td]:px-0 max-lg:[&>td]:py-1.5">
                    <Td className="max-lg:col-span-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={order.customerName} size="sm" />
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-ink">{order.customerName}</p>
                          <p className="mt-0.5 text-[10.5px] text-muted">
                            {order.customerTier === 'Non-member'
                              ? tr('Pelanggan walk-in', 'Walk-in customer')
                              : membershipTierLabel(order.customerTier, locale)}
                            {order.customerPhone && order.customerPhone !== '—' ? ` · ${order.customerPhone}` : ''}
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <Link
                        to="/pos/orders/$orderId"
                        params={{ orderId: order.id }}
                        className="font-semibold text-ink hover:text-forest-600"
                      >
                        #{order.id}
                      </Link>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {tr('Masuk', 'Received')} {formatTime(order.createdAt)} WIB
                      </p>
                    </Td>
                    <Td>
                      <p className="text-[12px] font-medium text-ink">
                        {order.items.map((item) => item.name).join(', ')}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-muted">{qtySummary(order.items)}</p>
                    </Td>
                    <Td>
                      <p className="numeric text-[12px] font-semibold text-ink">{formatTime(completedStamp(order))} WIB</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">{dateShort}</p>
                    </Td>
                    <Td>
                      <Pill tone={order.paymentMethod === 'Cash' ? 'neutral' : 'forest'}>
                        {paymentMethodLabel(order.paymentMethod, locale)}
                      </Pill>
                    </Td>
                    <Td align="right" className="numeric text-[12px] font-semibold text-ink max-lg:text-left">
                      {formatIDR(order.total)}
                    </Td>
                    <Td align="right">
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<ReceiptText className="h-3.5 w-3.5" />}
                        className="h-8 px-3 text-[11px]"
                        onClick={() => setReceiptOrder(order)}
                        aria-label={tr(`Lihat struk #${order.id}`, `View receipt #${order.id}`)}
                      >
                        {tr('Struk', 'Receipt')}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10.5px] text-muted">
                {tr(`Menampilkan ${rows.length} dari ${filtered.length} pelanggan selesai`, `Showing ${rows.length} of ${filtered.length} completed customers`)}
              </p>
              <Pagination page={currentPage} total={filtered.length} pageSize={PAGE_SIZE} onChange={setPage} />
            </div>
          </>
        )}
      </Card>

      <Modal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        title={tr('Struk pembayaran', 'Payment receipt')}
        description={receiptOrder ? `#${receiptOrder.id} · ${receiptOrder.customerName} · ${formatIDR(receiptOrder.total)}` : undefined}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceiptOrder(null)}>
              {tr('Tutup', 'Close')}
            </Button>
            {receiptOrder ? (
              <Link to="/pos/receipt/$orderId" params={{ orderId: receiptOrder.id }}>
                <Button icon={<Printer className="h-4 w-4" />}>{tr('Buka & cetak struk', 'Open & print receipt')}</Button>
              </Link>
            ) : null}
          </>
        }
      >
        {receiptOrder && branchForReceipt ? (
          <div className="mx-auto max-w-[440px] rounded-[20px] border border-line bg-surface p-5 shadow-card">
            <ReceiptPaper order={receiptOrder} branch={branchForReceipt} />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
