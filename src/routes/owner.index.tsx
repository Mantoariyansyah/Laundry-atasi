import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Download, TrendingUp } from 'lucide-react';
import { Button, Card, ErrorState, KpiStrip, Pill, Skeleton, StagePill, TableWrap, Td, Th } from '@/components/ui';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { BranchScopeTag } from '@/features/owner/components/OwnerTabs';
import { monthLabel } from '@/features/owner/ledger-helpers';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useToast } from '@/hooks/useToast';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { downloadCsv } from '@/lib/csv';
import { formatDateRangeLabel } from '@/lib/date-range';
import {
  formatDecimal,
  formatIDR,
  formatJt,
  formatNumber,
  formatTime,
  percent,
} from '@/lib/format';
import { paymentLabel, qtySummary } from '@/lib/labels';
import { ownerApi } from '@/services/owner.service';
import type { DashboardSummary } from '@/types/domain';

export const Route = createFileRoute('/owner/')({
  component: OwnerDashboardPage,
});

function dashboardFileName(scope: string, from: string, to: string): string {
  return `atasi-dashboard-${scope.toLowerCase()}-${from}_${to}.csv`;
}

function exportDashboard(data: DashboardSummary, from: string, to: string) {
  downloadCsv(
    dashboardFileName(data.scope, from, to),
    ['Month', 'Revenue (Rp juta)', 'In range'],
    data.revenueTrend.map((row) => [row.month, row.value, row.highlighted ? 'In selected range' : '']),
  );
}

function RevenueTrendCard({ data }: { data: DashboardSummary }) {
  const { tr, locale } = useI18n();
  const trend = data.revenueTrend.map((row) => ({
    ...row,
    label: monthLabel(row.key, locale, true).split(' ')[0],
  }));
  const max = Math.max(...trend.map((row) => row.value), 1);
  const peak = trend.reduce((best, row) => (row.value > best.value ? row : best), trend[0]);
  const first = trend[0];
  const last = trend[trend.length - 1];
  const growth = first && first.value > 0 ? ((peak.value - first.value) / first.value) * 100 : 0;
  const year = last ? last.key.slice(0, 4) : '';
  const periodLabel = tr(`Januari–Desember ${year}`, `January–December ${year}`);

  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{tr('Tren pendapatan', 'Revenue trend')}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">{periodLabel} · Rp juta</p>
        </div>
        <Pill tone="forest">{tr('12B', '12M')}</Pill>
      </div>

      <div className="mt-5 flex flex-1 flex-col">
        <div
          className="relative flex h-[214px] flex-col justify-between"
          role="img"
          aria-label={tr(
            `Pendapatan bulanan dari ${first?.label ?? ''} sampai ${last?.label ?? ''}, tertinggi ${formatDecimal(peak?.value ?? 0)} juta rupiah`,
            `Monthly revenue from ${first?.label ?? ''} to ${last?.label ?? ''}, peaking at ${formatDecimal(peak?.value ?? 0)} million rupiah`,
          )}
        >
          {[0, 1, 2, 3].map((line) => (
            <span key={line} className="absolute inset-x-0 h-px bg-line" style={{ top: `${(line / 3) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="relative flex h-full items-end justify-between gap-1 sm:gap-2.5">
            {trend.map((row) => {
              const heightPct = Math.max(6, (row.value / max) * 84);
              return (
                <div
                  key={row.key}
                  title={tr(
                    `${row.label} ${year} · Rp ${formatDecimal(row.value)} juta`,
                    `${row.label} ${year} · Rp ${formatDecimal(row.value)} million`,
                  )}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <span className="numeric mb-1.5 hidden text-[10.5px] font-semibold text-ink-2 sm:block">{formatDecimal(row.value)}</span>
                  <div
                    className={
                      row.highlighted
                        ? 'w-full max-w-[38px] rounded-t-[6px] rounded-b-[3px] bg-forest-700 shadow-[0_8px_16px_rgba(13,53,33,0.18)] sm:rounded-t-[8px]'
                        : 'w-full max-w-[38px] rounded-t-[6px] rounded-b-[3px] bg-[#cfe0d5] sm:rounded-t-[8px]'
                    }
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-1 sm:gap-2.5">
          {trend.map((row) => (
            <span
              key={row.key}
              className={cn(
                'flex-1 text-center text-[9.5px] sm:text-[10.5px]',
                row.highlighted ? 'font-semibold text-ink' : 'font-medium text-muted',
              )}
            >
              {row.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-line pt-3.5 text-[10.5px] text-muted">
        <TrendingUp className="h-3.5 w-3.5 shrink-0 text-forest-600" />
        <span>
          {tr('Pendapatan naik ', 'Revenue is up ')}
          <span className="font-semibold text-forest-600">{percent(growth)}</span>
          {tr(
            ` sejak ${first?.label} dan mencapai puncak di ${peak?.label} sebesar ${formatJt(peak?.value ?? 0)}.`,
            ` since ${first?.label} and peaked in ${peak?.label} at ${formatJt(peak?.value ?? 0)}.`,
          )}
        </span>
      </div>
    </Card>
  );
}

function BranchPerformanceCard({ data, rangeText }: { data: DashboardSummary; rangeText: string }) {
  const { tr } = useI18n();
  const max = Math.max(...data.branchPerformance.map((row) => row.revenueJt), 1);
  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{tr('Performa cabang', 'Branch performance')}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {tr(`Pendapatan per cabang · ${rangeText}`, `Revenue by branch · ${rangeText}`)}
          </p>
        </div>
        <span className="shrink-0 text-[10.5px] font-semibold text-forest-600">
          {data.branchCount === 1 ? tr('1 cabang', '1 branch') : tr(`Semua ${data.branchCount} cabang`, `All ${data.branchCount} branches`)}
        </span>
      </div>
      <ul className="mt-5 flex flex-1 flex-col justify-between gap-3">
        {data.branchPerformance.map((branch) => (
          <li key={branch.code} className="grid grid-cols-[92px_1fr_66px] items-center gap-3 sm:grid-cols-[104px_1fr_70px]">
            <span className="truncate text-[11.5px] font-medium text-ink-2">{branch.name}</span>
            <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#edf0ee]">
              <div
                className="h-full rounded-full bg-forest-700"
                style={{ width: `${Math.max(4, (branch.revenueJt / max) * 100)}%` }}
              />
            </div>
            <span className="numeric text-right text-[11.5px] font-semibold text-ink">{formatJt(branch.revenueJt)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const MIX_TRACK_WIDTH = 120;

/** Service mix bar: the leading service fills the whole 120px track, the rest scale against it. */
function mixShareBarPx(sharePct: number, maxSharePct: number): number {
  if (sharePct <= 0 || maxSharePct <= 0) return 0;
  return Math.min(MIX_TRACK_WIDTH, Math.max(2, Math.round((sharePct / maxSharePct) * MIX_TRACK_WIDTH)));
}

function ServiceMixCard({ data, rangeText }: { data: DashboardSummary; rangeText: string }) {
  const { tr } = useI18n();
  const maxShare = data.serviceMix.reduce((max, row) => Math.max(max, row.sharePct), 0);
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="section-title">{tr('Bauran layanan', 'Service mix')}</h2>
      <p className="mt-0.5 text-[11px] leading-4 text-muted">
        {tr(`Porsi pendapatan · ${rangeText}`, `Share of revenue · ${rangeText}`)}
      </p>
      <ul className="mt-4 space-y-5">
        {data.serviceMix.map((row, index) => (
          <li key={row.label} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-[11.5px] leading-[18px] font-medium text-ink">{row.label}</span>
            <span className="block h-[6px] w-[120px] shrink-0 overflow-hidden rounded-full bg-[#eef1ee]" aria-hidden="true">
              <span
                className={cn('block h-full rounded-full', index === 0 ? 'bg-forest-600' : 'bg-[#9cc3ac]')}
                style={{ width: `${mixShareBarPx(row.sharePct, maxShare)}px` }}
              />
            </span>
            <span className="numeric w-9 shrink-0 text-right text-[12px] leading-[18px] font-semibold text-ink">
              {Math.round(row.sharePct)}%
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PaymentMixCard({ data, rangeText }: { data: DashboardSummary; rangeText: string }) {
  const { tr } = useI18n();
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="section-title">{tr('Bauran pembayaran', 'Payment mix')}</h2>
      <p className="mt-0.5 text-[11px] leading-4 text-muted">
        {tr(
          `${formatJt(data.totalRevenueJt)} total terkumpul · ${rangeText}`,
          `${formatJt(data.totalRevenueJt)} total collected · ${rangeText}`,
        )}
      </p>
      <ul className="mt-4 space-y-2.5">
        {data.paymentMix.map((row) => (
          <li key={row.label} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-[11.5px] leading-[18px] font-medium text-ink">{row.label}</span>
            <span className="numeric text-[11.5px] leading-[18px] font-semibold whitespace-nowrap text-ink">
              {formatJt(row.amountJt)}
            </span>
            <span className="numeric w-9 shrink-0 text-right text-[11.5px] leading-[18px] text-muted">
              {Math.round(row.sharePct)}%
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function OwnerDashboardPage() {
  const { scope, scopeLabel, branchName } = useBranchScope();
  const { tr, locale } = useI18n();
  const { from, to } = useDateRangeScope();
  const now = useClock();
  const toast = useToast();
  const rangeText = formatDateRangeLabel(from, to, locale);
  const previousLabel = tr('vs periode sebelumnya', 'vs previous period');
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['owner-dashboard', scope, from, to],
    queryFn: () => ownerApi.dashboard(scope, from, to),
  });
  const displayScopeLabel = scope === 'ALL' ? tr('Semua cabang', scopeLabel) : scopeLabel;

  if (isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-[112px] rounded-[22px]" />
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Skeleton className="h-[360px] rounded-[22px]" />
          <Skeleton className="h-[360px] rounded-[22px]" />
        </div>
        <Skeleton className="h-[340px] rounded-[22px]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title={tr('Gagal memuat dasbor pemilik', 'We couldn’t load the owner dashboard')}
        description={tr(
          'Dasbor tidak merespons. Tidak ada data yang diubah — periksa koneksi Anda dan coba lagi.',
          'The dashboard didn’t respond. Nothing was changed — check your connection and try again.',
        )}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  const onExport = () => {
    exportDashboard(data, from, to);
    toast.success(
      tr('Laporan diekspor', 'Report exported'),
      tr(
        `${dashboardFileName(data.scope, from, to)} · ${data.revenueTrend.length} bulan tren pendapatan.`,
        `${dashboardFileName(data.scope, from, to)} · ${data.revenueTrend.length} months of revenue trend.`,
      ),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Dasbor', 'Dashboard')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {rangeText} · {displayScopeLabel} · {tr('Diperbarui', 'Updated')} {formatTime(now)} WIB
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
          <Button variant="outline" className="w-full justify-center whitespace-nowrap sm:w-auto sm:shrink-0" icon={<Download className="h-4 w-4" />} onClick={onExport}>
            {tr('Ekspor laporan', 'Export report')}
          </Button>
        </div>
      </div>

      <KpiStrip
        items={[
          {
            label: tr('Total pendapatan', 'Total revenue'),
            value: formatJt(data.totalRevenueJt),
            hint: `${data.revenueGrowthPct >= 0 ? '+' : ''}${formatDecimal(data.revenueGrowthPct)}% ${previousLabel}`,
            hintTone: 'forest',
          },
          {
            label: tr('Total pesanan', 'Total orders'),
            value: formatNumber(data.totalOrders),
            hint: `${data.ordersGrowthPct >= 0 ? '+' : ''}${formatDecimal(data.ordersGrowthPct)}% ${previousLabel}`,
            hintTone: 'forest',
          },
          {
            label: tr('Pesanan aktif', 'Active orders'),
            value: formatNumber(data.activeOrders),
            hint: tr(`${formatNumber(data.inProduction)} dalam proses`, `${formatNumber(data.inProduction)} in production`),
            hintTone: 'amber',
          },
          {
            label: tr('Pesanan selesai', 'Completed orders'),
            value: formatNumber(data.completedOrders),
            hint: tr(`${percent(data.completionRatePct)} tingkat selesai`, `${percent(data.completionRatePct)} completion rate`),
            hintTone: 'muted',
          },
          {
            label: tr('Total pelanggan', 'Total customers'),
            value: formatNumber(data.totalCustomers),
            hint: tr(`+${formatNumber(data.newCustomers)} pelanggan baru`, `+${formatNumber(data.newCustomers)} new customers`),
            hintTone: 'forest',
          },
          {
            label: tr('Biaya operasional', 'Operating expenses'),
            value: formatJt(data.operatingExpensesJt),
            hint: tr(`Gaji ${formatJt(data.payrollJt)}`, `Payroll ${formatJt(data.payrollJt)}`),
            hintTone: 'muted',
          },
          {
            label: tr('Est. laba bersih', 'Est. net profit'),
            value: formatJt(data.netProfitJt),
            hint: `Margin ${percent(data.marginPct)}`,
            hintTone: 'forest',
          },
        ]}
      />

      <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <RevenueTrendCard data={data} />
        <BranchPerformanceCard data={data} rangeText={rangeText} />
      </div>

      <div className="grid gap-4 grid-cols-1 xl:grid-cols-2">
        <ServiceMixCard data={data} rangeText={rangeText} />
        <PaymentMixCard data={data} rangeText={rangeText} />
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="section-title">{tr('Transaksi terbaru', 'Recent transactions')}</h2>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {data.branchCount === 1
                ? tr(`Tiket terbaru di ${displayScopeLabel} · ${rangeText}`, `Latest tickets at ${data.scopeLabel} · ${rangeText}`)
                : tr(`Tiket terbaru di semua cabang · ${rangeText}`, `Latest tickets across all branches · ${rangeText}`)}
            </p>
          </div>
          <Link to="/owner/orders" className="text-[11.5px] font-semibold text-forest-600 hover:underline">
            {tr('Lihat semua pesanan', 'View all orders')}
          </Link>
        </div>

        {data.recentOrders.length === 0 ? (
          <p className="mt-6 rounded-[16px] bg-chip px-4 py-6 text-center text-[12px] text-muted">
            {tr(`Belum ada transaksi pada ${rangeText} di cakupan ini.`, `No tickets fall within ${rangeText} for this scope.`)}
          </p>
        ) : (
          <TableWrap className="mt-4">
            <thead>
              <tr>
                <Th>{tr('Pesanan', 'Order')}</Th>
                <Th>{tr('Pelanggan', 'Customer')}</Th>
                <Th>{tr('Cabang', 'Branch')}</Th>
                <Th>{tr('Layanan', 'Service')}</Th>
                <Th align="right">{tr('Nominal', 'Amount')}</Th>
                <Th>{tr('Pembayaran', 'Payment')}</Th>
                <Th>{tr('Status', 'Status')}</Th>
                <Th align="right">{tr('Waktu', 'Time')}</Th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.map((order) => {
                const primary = order.items[0];
                return (
                  <tr key={order.id} className="transition hover:bg-tint-2/60">
                    <Td className="whitespace-nowrap">
                      <Link
                        to="/owner/orders/$orderId"
                        params={{ orderId: order.id }}
                        className="numeric font-semibold text-ink hover:text-forest-600"
                      >
                        #{order.id}
                      </Link>
                    </Td>
                    <Td className="font-semibold whitespace-nowrap text-ink">{order.customerName}</Td>
                    <Td className="whitespace-nowrap text-muted">{branchName(order.branchCode).replace('Atasi ', '')}</Td>
                    <Td className="text-muted">
                      {primary ? `${primary.name} · ${qtySummary([primary])}` : '—'}
                    </Td>
                    <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">
                      {formatIDR(order.total)}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{paymentLabel(order.paymentMethod, true)}</Td>
                    <Td>
                      <StagePill stage={order.paymentStatus === 'Unpaid' ? 'Awaiting payment' : order.stage} />
                    </Td>
                    <Td align="right" className="numeric whitespace-nowrap text-muted">
                      {formatTime(order.createdAt)} WIB
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
