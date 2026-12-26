import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Banknote, CalendarDays, ChevronRight, ClipboardList, Clock3, Plus, QrCode, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Card, ErrorState, Input, Skeleton, TableWrap, Td, Th } from '@/components/ui';
import { MonthlyRevenueChart } from '@/features/pos/components/MonthlyRevenueChart';
import { PosStagePill } from '@/features/pos/components/PosStagePill';
import { PosCashierShift } from '@/features/pos/components/PosCashierShift';
import { useClock } from '@/hooks/useClock';
import { useSession } from '@/hooks/useSession';
import { useI18n } from '@/i18n/useI18n';
import { todayDateInput } from '@/lib/clock';
import { formatDateLong, formatDateShort, formatIDR, formatNumber, formatTime, formatWeekdayLong } from '@/lib/format';
import { paymentLabel } from '@/lib/labels';
import { catalogApi } from '@/services/catalog.service';
import { posApi } from '@/services/pos.service';

export const Route = createFileRoute('/pos/')({
  component: PosDashboardPage,
});

function shiftTiming(nowIso: string, openedAt?: string, endsAt?: string, isId = true) {
  const now = new Date(nowIso).getTime();
  const start = new Date(openedAt ?? '2026-12-16T08:00:00+07:00').getTime();
  const end = new Date(endsAt ?? '2026-12-16T16:00:00+07:00').getTime();
  const remainingMin = Math.max(0, Math.floor((end - now) / 60000));
  const elapsedMin = Math.max(0, Math.floor((now - start) / 60000));
  const pct = Math.max(0, Math.min(100, ((now - start) / Math.max(1, end - start)) * 100));
  const unit = isId ? 'j' : 'h';
  return {
    remaining: `${Math.floor(remainingMin / 60)}${unit} ${remainingMin % 60}m`,
    elapsed: `${Math.floor(elapsedMin / 60)}${unit} ${Math.floor(elapsedMin % 60)}m`,
    elapsedMinutes: elapsedMin,
    pct,
  };
}

function KpiCard({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  tone: 'forest' | 'amber' | 'info';
  label: string;
  value: string;
  hint: string;
}) {
  const toneClass =
    tone === 'amber'
      ? 'bg-amber-bg text-amber-ink'
      : tone === 'info'
        ? 'bg-info-bg text-info-ink'
        : 'bg-tint text-forest-600';
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[20px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${toneClass}`}>{icon}</span>
        <p className="min-w-0 text-[11px] leading-4 font-medium text-muted">{label}</p>
      </div>
      <p className="numeric text-[22px] leading-7 font-semibold tracking-[-0.03em] whitespace-nowrap text-ink">{value}</p>
      <p className="truncate text-[10.5px] leading-4 text-muted">{hint}</p>
    </div>
  );
}

function sharePct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function PosDashboardPage() {
  const session = useSession();
  const { tr, isId } = useI18n();
  const now = useClock();
  const today = todayDateInput();
  const [date, setDate] = useState(today);
  const isToday = date === today;

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['pos-dashboard', date],
    queryFn: () => posApi.dashboard(date),
    placeholderData: keepPreviousData,
  });
  const shiftQuery = useQuery({ queryKey: ['pos-shift'], queryFn: posApi.shift });
  const shift = shiftQuery.data;
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });
  const branchName = branches.find((branch) => branch.code === shift?.branchCode)?.name ?? shift?.branchCode ?? '';

  const firstName = (session?.name ?? 'Siti').split(' ')[0];

  if (shiftQuery.isError) {
    return <ErrorState title={tr('Gagal memuat status kasir', 'Could not load till status')} onRetry={() => void shiftQuery.refetch()} />;
  }
  if (shift?.status === 'Closed') {
    return <PosCashierShift key={shift.shiftId} shift={shift} dailyRevenue={isToday ? (data?.collectedToday ?? 0) : 0} />;
  }

  if (isPending || !shift) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[104px] rounded-[20px]" />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-12">
          <div className="space-y-4 xl:col-span-8">
            <Skeleton className="h-[360px] rounded-[22px]" />
            <Skeleton className="h-[330px] rounded-[22px]" />
          </div>
          <Skeleton className="h-[360px] rounded-[22px] xl:col-span-4" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title={tr('Gagal memuat ringkasan kasir', 'We couldn’t load the till summary')}
        description={tr(
          'Dasbor tidak merespons. Tidak ada tagihan yang dibuat — coba muat ulang angka.',
          'The dashboard didn’t respond. Nothing was charged — try loading the figures again.',
        )}
        onRetry={() => void refetch()}
      />
    );
  }

  const timing = shiftTiming(now, shift?.openedAt, shift?.endsAt, isId);
  const remainingToClose = timing.remaining;
  const shiftOpen = (shift?.status ?? 'Open') === 'Open';
  const dateShort = formatDateShort(date);
  const dateLong = formatDateLong(date);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <h1 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.035em] text-ink sm:text-[34px]">
            {tr(`Selamat pagi, ${firstName}`, `Good morning, ${firstName}`)}
          </h1>
          <p className="mt-1.5 text-[12px] leading-5 text-muted">
            {formatWeekdayLong(now)} · {shift.branchCode} ·{' '}
            {shift?.label === 'Morning shift' ? tr('Shift pagi', 'Morning shift') : shift?.label ?? tr('Shift pagi', 'Morning shift')}{' '}
            {shiftOpen
              ? tr(`berakhir dalam ${remainingToClose}`, `ends in ${remainingToClose}`)
              : tr('telah ditutup', 'closed for the day')}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label htmlFor="pos-dashboard-date" className="mb-1 block text-[10.5px] leading-4 font-medium text-muted">
              {tr('Tanggal', 'Date')}
            </label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <Input
                id="pos-dashboard-date"
                type="date"
                value={date}
                min="2026-01-01"
                max={today}
                onChange={(event) => setDate(event.target.value || today)}
                className="h-10 w-[170px] rounded-full pr-3 pl-9 text-[12px] font-semibold"
              />
            </div>
          </div>
          <Link to="/pos/orders">
            <Button variant="outline" icon={<Clock3 className="h-4 w-4" />}>
              {tr('Riwayat pesanan', 'Order history')}
            </Button>
          </Link>
          <Link to="/pos/new">
            <Button icon={<Plus className="h-4 w-4" />}>{tr('Transaksi baru', 'New transaction')}</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={<ClipboardList className="h-5 w-5" />}
          tone="forest"
          label={isToday ? tr('Diterima hari ini', 'Received today') : tr(`Diterima · ${dateShort}`, `Received · ${dateShort}`)}
          value={String(data.receivedToday)}
          hint={tr(
            `${data.paidToday} lunas · ${data.completedToday} selesai`,
            `${data.paidToday} paid · ${data.completedToday} completed`,
          )}
        />
        <KpiCard
          icon={<Wallet className="h-5 w-5" />}
          tone="forest"
          label={isToday ? tr('Pendapatan total hari ini', 'Total revenue today') : tr('Pendapatan total', 'Total revenue')}
          value={formatIDR(data.collectedToday)}
          hint={tr(
            `Rata-rata transaksi ${formatIDR(data.avgTicket)}`,
            `Avg. ticket ${formatIDR(data.avgTicket)}`,
          )}
        />
        <KpiCard
          icon={<Banknote className="h-5 w-5" />}
          tone="forest"
          label={tr('Pendapatan tunai', 'Cash revenue')}
          value={formatIDR(data.cashCollected)}
          hint={tr(
            `${sharePct(data.cashCollected, data.collectedToday)}% dari pendapatan`,
            `${sharePct(data.cashCollected, data.collectedToday)}% of revenue`,
          )}
        />
        <KpiCard
          icon={<QrCode className="h-5 w-5" />}
          tone="info"
          label={tr('Pendapatan QRIS', 'QRIS revenue')}
          value={formatIDR(data.qrisCollected)}
          hint={tr(
            `${sharePct(data.qrisCollected, data.collectedToday)}% dari pendapatan`,
            `${sharePct(data.qrisCollected, data.collectedToday)}% of revenue`,
          )}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="section-title">{tr('Pesanan terbaru', 'Recent orders')}</h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {tr(`Pesanan yang diterima pada ${dateLong}`, `Tickets received on ${dateLong}`)}
                </p>
              </div>
              <Link to="/pos/orders" className="text-[11.5px] font-semibold text-forest-600 hover:underline">
                {tr('Lihat semua', 'View all')}
              </Link>
            </div>
            {data.recentOrders.length === 0 ? (
              <div className="mt-4 rounded-[18px] border border-dashed border-sage-2 bg-tint-2/60 px-5 py-10 text-center">
                <p className="text-[12.5px] font-semibold text-ink">
                  {tr(`Belum ada pesanan pada ${dateShort}`, `No orders received on ${dateShort}`)}
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  {tr('Pilih tanggal lain, atau mulai transaksi baru untuk mencatat pesanan.', 'Pick another date, or start a new transaction to record an order.')}
                </p>
                {isToday ? (
                  <Link to="/pos/new" className="mt-3 inline-block">
                    <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />}>
                      {tr('Transaksi baru', 'New transaction')}
                    </Button>
                  </Link>
                ) : null}
              </div>
            ) : (
              <>
                <TableWrap className="mt-4">
                  <thead>
                    <tr>
                      <Th>{tr('Pesanan', 'Order')}</Th>
                      <Th>{tr('Pelanggan', 'Customer')}</Th>
                      <Th>{tr('Layanan', 'Services')}</Th>
                      <Th align="right">{tr('Nominal', 'Amount')}</Th>
                      <Th>{tr('Status', 'Status')}</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((order) => (
                      <tr key={order.id} className="transition hover:bg-tint-2/60">
                        <Td>
                          <Link to="/pos/orders/$orderId" params={{ orderId: order.id }} className="font-semibold text-ink hover:text-forest-600">
                            #{order.id}
                          </Link>
                          <p className="mt-0.5 text-[10.5px] text-muted">
                            {formatTime(order.createdAt)} · {paymentLabel(order.paymentMethod)}
                          </p>
                        </Td>
                        <Td className="font-semibold whitespace-nowrap text-ink">{order.customerName}</Td>
                        <Td className="max-w-[220px] text-muted">
                          {order.items.map((item) => item.name).join(' + ')}
                          {order.items.length === 1 ? ` · ${order.items[0].qty.toLocaleString('id-ID', { maximumFractionDigits: 1 })} ${order.items[0].unit}` : ''}
                        </Td>
                        <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">
                          {formatIDR(order.total)}
                        </Td>
                        <Td>
                          <PosStagePill stage={order.stage} />
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
                <p className="mt-3 text-[10.5px] text-muted">
                  {tr(
                    `Menampilkan ${data.recentOrders.length} dari ${data.receivedToday} pesanan pada ${dateShort} · Data diperbarui langsung`,
                    `Showing ${data.recentOrders.length} of ${data.receivedToday} tickets on ${dateShort} · All figures refresh live`,
                  )}
                </p>
              </>
            )}
          </Card>

          <MonthlyRevenueChart points={data.monthlyRevenue} branchName={branchName} />
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-4">
          <div className="gradient-forest-deep relative overflow-hidden rounded-[22px] p-5 text-white shadow-[0_14px_30px_rgba(13,53,33,0.22)]">
            <div className="pointer-events-none absolute -top-14 -right-14 h-48 w-48 rounded-full border border-white/10" aria-hidden="true" />
            <div className="pointer-events-none absolute top-9 right-5 h-24 w-24 rounded-full border border-white/10" aria-hidden="true" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[16px] leading-5 font-semibold tracking-[-0.015em]">{tr('Ringkasan shift', 'Shift at a glance')}</h2>
                <p className="mt-1 text-[10.5px] text-white/65">
                  {tr(`Dibuka pukul ${formatTime(shift?.openedAt ?? '2026-12-16T08:00:00+07:00')} WIB`, `Opened at ${formatTime(shift?.openedAt ?? '2026-12-16T08:00:00+07:00')} WIB`)}
                </p>
                <p className="text-[10.5px] text-white/65">
                  {tr(`Berjalan ${timing.elapsed} · sisa ${timing.remaining}`, `Elapsed ${timing.elapsed} · ${timing.remaining} remaining`)}
                </p>
              </div>
              <span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-semibold text-mint">
                {shiftOpen ? tr('Sedang shift', 'On shift') : tr('Ditutup', 'Closed')}
              </span>
            </div>
            <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-white" style={{ width: `${timing.pct}%` }} />
            </div>
            <div className="relative mt-4 flex items-center justify-between gap-3">
              <p className="text-[11px] text-white/65">{tr('Perkiraan kas di laci', 'Expected cash in drawer')}</p>
              <p className="numeric inline-flex shrink-0 items-baseline justify-end gap-1.5 whitespace-nowrap text-white">
                <span className="text-[11px] leading-none font-medium text-white/65">Rp</span>
                <span className="text-[22px] leading-7 font-semibold tracking-[-0.025em] tabular-nums">
                  {formatNumber(shift?.expectedCash ?? 0)}
                </span>
              </p>
            </div>
            <a href="#kasir" className="relative mt-4 inline-flex items-center gap-1 text-[11.5px] font-semibold text-mint hover:underline">
              {tr('Tutup shift', 'Close shift')} <ChevronRight className="h-3.5 w-3.5" />
            </a>
          </div>

          <PosCashierShift key={shift.shiftId} shift={shift} dailyRevenue={isToday ? data.collectedToday : shift.collected} />
          <Card className="p-5">
            <h2 className="section-title">{tr('Layanan terlaris', 'Top services')}</h2>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {tr(`Berdasarkan pesanan yang diterima pada ${dateShort}`, `By tickets received on ${dateShort}`)}
            </p>
            {data.topServices.length === 0 ? (
              <p className="mt-4 rounded-[14px] bg-tint-2 px-4 py-4 text-center text-[11px] text-muted">
                {tr('Belum ada layanan pada tanggal ini.', 'No services sold on this date yet.')}
              </p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {data.topServices.map((row) => (
                  <div key={row.name}>
                    <div className="flex items-center justify-between gap-3 text-[11.5px]">
                      <span className="truncate font-medium text-ink-2">{row.name}</span>
                      <span className="shrink-0 text-[10.5px] text-muted">
                        {tr(`${row.tickets} tiket`, `${row.tickets} ${row.tickets === 1 ? 'ticket' : 'tickets'}`)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#edf0ee]">
                      <div
                        className="h-full rounded-full bg-forest-700"
                        style={{ width: `${Math.max(8, (row.tickets / Math.max(1, row.max)) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
