import { useMemo } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  Button,
  Card,
  ErrorState,
  KpiStrip,
  Skeleton,
  TableSkeleton,
  TableWrap,
  Td,
  Th,
} from '@/components/ui';
import { DateRangeFilter } from '@/features/owner/date-range/DateRangeFilter';
import { BranchScopeTag } from '@/features/owner/components/OwnerTabs';
import { useBranchScope } from '@/hooks/useBranchScope';
import { useClock } from '@/hooks/useClock';
import { useDateRangeScope } from '@/hooks/useDateRangeScope';
import { useToast } from '@/hooks/useToast';
import { downloadCsv } from '@/lib/csv';
import { formatDateRangeLabel, monthOverlapsRange } from '@/lib/date-range';
import { formatDecimal, formatJt, formatNumber, formatTime } from '@/lib/format';
import { useI18n } from '@/i18n/useI18n';
import { ownerApi } from '@/services/owner.service';

export const Route = createFileRoute('/owner/finance')({
  component: OwnerFinancePage,
});

function marginClass(margin: number): string {
  if (margin >= 30) return 'text-forest-600';
  if (margin >= 20) return 'text-ink';
  return 'text-amber-ink';
}

function shareOfRevenue(partJt: number, revenueJt: number): string {
  if (revenueJt <= 0) return '0,0%';
  return `${formatDecimal((partJt / revenueJt) * 100)}%`;
}

function OwnerFinancePage() {
  const { tr, locale } = useI18n();
  const { scope, scopeLabel } = useBranchScope();
  const { from, to } = useDateRangeScope();
  const toast = useToast();
  const now = useClock();
  const rangeText = formatDateRangeLabel(from, to, locale);
  const previousLabel = tr('vs periode sebelumnya', 'vs previous period');

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['owner-finance', scope, from, to],
    queryFn: () => ownerApi.finance(scope, from, to),
  });

  const exportReport = () => {
    if (!data) return;
    const rows: (string | number)[][] = [
      ...data.branchRows.map((row) => [
        'Branch P&L',
        `${row.code} · ${row.name}`,
        row.orders,
        formatDecimal(row.revenueJt),
        formatDecimal(row.totalExpensesJt),
        formatDecimal(row.netProfitJt),
        formatDecimal(row.marginPct),
      ]),
      [
        'Branch P&L',
        `Total · ${scopeLabel}`,
        data.orders,
        formatDecimal(data.revenueJt),
        formatDecimal(data.totalExpensesJt),
        formatDecimal(data.netProfitJt),
        formatDecimal(data.marginPct),
      ],
      ...data.monthly.map((row) => [
        'Monthly summary',
        row.month,
        '',
        formatDecimal(row.revenueJt),
        formatDecimal(row.expensesJt),
        formatDecimal(row.netProfitJt),
        formatDecimal(row.marginPct),
      ]),
      ...data.operatingCosts.map((row) => ['Operating costs', row.label, '', '', formatDecimal(row.amountJt), '', '']),
    ];
    const filename = `atasi-finance-${scope.toLowerCase()}-${from}_${to}.csv`;
    downloadCsv(
      filename,
      ['Section', 'Period / Branch', 'Orders', 'Revenue (Rp jt)', 'Expenses (Rp jt)', 'Net profit (Rp jt)', 'Margin (%)'],
      rows,
    );
    toast.success(
      tr('Laporan keuangan diekspor', 'Finance report exported'),
      tr(
        `Laba rugi cabang, ringkasan bulanan, dan biaya disimpan ke ${filename}`,
        `Branch P&L, monthly summary and costs saved to ${filename}`,
      ),
    );
  };

  const monthlyRows = useMemo(() => data?.monthly ?? [], [data]);

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-[420px]" />
        <Skeleton className="h-[104px] rounded-[22px]" />
        <Card className="p-5 sm:p-6">
          <TableSkeleton rows={8} cols={7} />
        </Card>
        <div className="grid gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Skeleton className="h-[300px] rounded-[22px]" />
          <Skeleton className="h-[300px] rounded-[22px]" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title={tr('Kami tidak dapat memuat data keuangan', 'We couldn’t load finance data')}
        description={tr('Data pendapatan dan biaya tidak merespons. Tidak ada angka yang berubah — periksa koneksi dan coba lagi.', 'Revenue and expense figures didn’t respond. No numbers were changed — check your connection and try again.')}
        onRetry={() => void refetch()}
        className="py-20"
      />
    );
  }

  const payrollPct = shareOfRevenue(data.payrollJt, data.revenueJt);
  const operatingPct = shareOfRevenue(data.operatingJt, data.revenueJt);
  const expensesPct = shareOfRevenue(data.totalExpensesJt, data.revenueJt);
  const branchCountLabel = tr(
    `${data.branchRows.length} cabang`,
    `${data.branchRows.length} ${data.branchRows.length === 1 ? 'branch' : 'branches'}`,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-nowrap md:items-start md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="page-title">{tr('Manajemen Keuangan', 'Finance Management')}</h1>
            <BranchScopeTag />
          </div>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            {tr(`${rangeText} · ${scopeLabel} · Pendapatan, pengeluaran, dan laba bersih`, `${rangeText} · ${scopeLabel} · Revenue, expenses and net profit`)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:shrink-0 md:flex-nowrap md:justify-end">
          <DateRangeFilter className="w-full min-w-0 sm:w-auto sm:shrink-0" />
          <Button variant="outline" className="w-full justify-center whitespace-nowrap sm:w-auto sm:shrink-0" icon={<Download className="h-4 w-4" />} onClick={exportReport}>
            {tr('Ekspor laporan', 'Export report')}
          </Button>
        </div>
      </div>

      <KpiStrip
        columns={6}
        items={[
          {
            label: tr('Pendapatan', 'Revenue'),
            value: formatJt(data.revenueJt),
            hint: `${data.revenueGrowthPct >= 0 ? '+' : ''}${formatDecimal(data.revenueGrowthPct)}% ${previousLabel}`,
            hintTone: 'forest',
          },
          {
            label: tr('Total pesanan', 'Total orders'),
            value: formatNumber(data.orders),
            hint: `${data.ordersGrowthPct >= 0 ? '+' : ''}${formatDecimal(data.ordersGrowthPct)}% ${previousLabel}`,
            hintTone: 'forest',
          },
          {
            label: tr('Penggajian', 'Payroll'),
            value: formatJt(data.payrollJt),
            hint: tr(`${payrollPct} dari pendapatan`, `${payrollPct} of revenue`),
            hintTone: 'muted',
          },
          {
            label: tr('Biaya operasional', 'Operating costs'),
            value: formatJt(data.operatingJt),
            hint: tr(`${operatingPct} dari pendapatan`, `${operatingPct} of revenue`),
            hintTone: 'muted',
          },
          {
            label: tr('Total pengeluaran', 'Total expenses'),
            value: formatJt(data.totalExpensesJt),
            hint: tr(`${expensesPct} dari pendapatan`, `${expensesPct} of revenue`),
            hintTone: 'muted',
          },
          {
            label: tr('Laba bersih', 'Net profit'),
            value: formatJt(data.netProfitJt),
            hint: tr(`Margin ${formatDecimal(data.marginPct)}%`, `Margin ${formatDecimal(data.marginPct)}%`),
            hintTone: 'forest',
          },
        ]}
      />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <h2 className="section-title">{tr(`Laba rugi cabang · ${rangeText}`, `Branch P&L · ${rangeText}`)}</h2>
          <p className="text-[10.5px] leading-4 text-muted">{tr(`Angka dalam Rp juta · Diperbarui ${formatTime(now)} WIB`, `Figures in Rp juta · Updated ${formatTime(now)} WIB`)}</p>
        </div>

        <TableWrap className="mt-3">
          <thead>
            <tr>
              <Th>{tr('Cabang', 'Branch')}</Th>
              <Th align="right">{tr('Total pesanan', 'Total orders')}</Th>
              <Th align="right">{tr('Pendapatan', 'Revenue')}</Th>
              <Th align="right">{tr('Penggajian', 'Payroll')}</Th>
              <Th align="right">{tr('Biaya operasional', 'Operating costs')}</Th>
              <Th align="right">{tr('Total biaya', 'Total expenses')}</Th>
              <Th align="right">{tr('Laba bersih', 'Net profit')}</Th>
              <Th align="right">{tr('Margin', 'Margin')}</Th>
            </tr>
          </thead>
          <tbody>
            {data.branchRows.map((row) => (
              <tr key={row.code} className="transition hover:bg-tint-2/60">
                <Td>
                  <div className="flex items-center gap-2.5">
                    <span className="numeric inline-flex h-7 min-w-[44px] items-center justify-center rounded-[9px] bg-chip px-2 text-[10px] font-semibold text-ink-2">
                      {row.code}
                    </span>
                    <span className="font-semibold whitespace-nowrap text-ink">{row.name}</span>
                  </div>
                </Td>
                <Td align="right" className="numeric whitespace-nowrap text-ink">{formatNumber(row.orders)}</Td>
                <Td align="right" className="numeric whitespace-nowrap text-ink">{formatJt(row.revenueJt)}</Td>
                <Td align="right" className="numeric whitespace-nowrap text-ink-2">{formatJt(row.payrollJt)}</Td>
                <Td align="right" className="numeric whitespace-nowrap text-ink-2">{formatJt(row.operatingJt)}</Td>
                <Td align="right" className="numeric whitespace-nowrap text-ink-2">{formatJt(row.totalExpensesJt)}</Td>
                <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">{formatJt(row.netProfitJt)}</Td>
                <Td align="right" className={`numeric font-semibold whitespace-nowrap ${marginClass(row.marginPct)}`}>
                  {formatDecimal(row.marginPct)}%
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-[10.5px] text-muted">
          <span>
            {tr(
              `Total · ${formatNumber(data.orders)} pesanan · Pendapatan ${formatJt(data.revenueJt)} · Biaya ${formatJt(data.totalExpensesJt)} · Laba bersih ${formatJt(data.netProfitJt)} · Margin ${formatDecimal(data.marginPct)}%`,
              `Total · ${formatNumber(data.orders)} orders · Revenue ${formatJt(data.revenueJt)} · Expenses ${formatJt(data.totalExpensesJt)} · Net profit ${formatJt(data.netProfitJt)} · Margin ${formatDecimal(data.marginPct)}%`,
            )}
          </span>
          <span>{branchCountLabel}</span>
        </div>
      </Card>

      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <h2 className="section-title">{tr('Ringkasan bulanan', 'Monthly summary')}</h2>
          <TableWrap className="mt-3">
            <thead>
              <tr>
                <Th>{tr('Bulan', 'Month')}</Th>
                <Th align="right">{tr('Pendapatan', 'Revenue')}</Th>
                <Th align="right">{tr('Pengeluaran', 'Expenses')}</Th>
                <Th align="right">{tr('Laba bersih', 'Net profit')}</Th>
                <Th align="right">{tr('Margin', 'Margin')}</Th>
              </tr>
            </thead>
            <tbody>
              {monthlyRows.map((row) => {
                const isSelected = monthOverlapsRange(row.key, from, to);
                return (
                  <tr key={row.key} className={isSelected ? 'bg-tint-2/50' : 'transition hover:bg-tint-2/60'}>
                    <Td className={isSelected ? 'font-semibold whitespace-nowrap text-ink' : 'whitespace-nowrap text-ink-2'}>{row.month}</Td>
                    <Td align="right" className={`numeric whitespace-nowrap ${isSelected ? 'font-semibold text-ink' : 'text-ink-2'}`}>
                      {formatJt(row.revenueJt)}
                    </Td>
                    <Td align="right" className={`numeric whitespace-nowrap ${isSelected ? 'font-semibold text-ink' : 'text-ink-2'}`}>
                      {formatJt(row.expensesJt)}
                    </Td>
                    <Td align="right" className="numeric font-semibold whitespace-nowrap text-ink">{formatJt(row.netProfitJt)}</Td>
                    <Td align="right" className={`numeric whitespace-nowrap ${isSelected ? 'font-semibold text-forest-600' : 'text-muted'}`}>
                      {formatDecimal(row.marginPct)}%
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="section-title">{tr('Rincian biaya operasional', 'Operating cost breakdown')}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">{formatJt(data.operatingJt)} · {rangeText}</p>
          <ul className="mt-4 space-y-3">
            {data.operatingCosts.map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-4 text-[12px]">
                <span className="text-ink-2">{row.label}</span>
                <span className="numeric font-semibold whitespace-nowrap text-ink">{formatJt(row.amountJt)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-3.5 text-[12.5px]">
            <span className="font-semibold text-ink">{tr('Total biaya operasional', 'Total operating costs')}</span>
            <span className="numeric font-semibold whitespace-nowrap text-ink">{formatJt(data.operatingJt)}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}