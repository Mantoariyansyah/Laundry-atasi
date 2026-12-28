import { TrendingUp } from 'lucide-react';
import { Card, Pill } from '@/components/ui';
import { monthLabel } from '@/features/owner/ledger-helpers';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { formatDecimal, formatIDR, formatJt } from '@/lib/format';
import type { MonthlyRevenuePoint } from '@/types/domain';

/** POS dashboard chart: one bar per month of the calendar year, with the selected date's month highlighted. */
export function MonthlyRevenueChart({ points, branchName }: { points: MonthlyRevenuePoint[]; branchName?: string }) {
  const { tr, locale } = useI18n();
  if (points.length === 0) return null;

  const trend = points.map((row) => ({
    ...row,
    label: monthLabel(row.key, locale, true).split(' ')[0],
    longLabel: monthLabel(row.key, locale),
    valueJt: row.value / 1_000_000,
  }));
  const max = Math.max(...trend.map((row) => row.value), 1);
  const peak = trend.reduce((best, row) => (row.value > best.value ? row : best), trend[0]);
  const selected = trend.find((row) => row.highlighted) ?? null;
  const total = trend.reduce((sum, row) => sum + row.value, 0);
  const last = trend[trend.length - 1];
  const year = last.key.slice(0, 4);
  const periodLabel = tr(`Januari–Desember ${year}`, `January–December ${year}`);

  return (
    <Card className="min-w-0 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">{tr('Grafik pendapatan bulanan', 'Monthly revenue')}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {periodLabel}
            {branchName ? ` · ${branchName}` : ''} · {tr('Rp juta', 'Rp million')}
          </p>
        </div>
        <Pill tone="forest">{tr('12 bulan', '12 months')}</Pill>
      </div>

      <div className="mt-5">
        <div
          className="relative flex h-[190px] flex-col justify-between sm:h-[210px]"
          role="img"
          aria-label={tr(
            `Grafik pendapatan bulanan ${periodLabel}, tertinggi ${peak.longLabel} sebesar ${formatJt(peak.valueJt)}`,
            `Monthly revenue chart for ${periodLabel}, peaking in ${peak.longLabel} at ${formatJt(peak.valueJt)}`,
          )}
        >
          {[0, 1, 2, 3].map((line) => (
            <span
              key={line}
              className="absolute inset-x-0 h-px bg-line"
              style={{ top: `${(line / 3) * 100}%` }}
              aria-hidden="true"
            />
          ))}
          <div className="relative flex h-full items-end justify-between gap-1 sm:gap-2">
            {trend.map((row) => {
              const heightPct = Math.max(6, (row.value / max) * 84);
              return (
                <div
                  key={row.key}
                  title={`${row.longLabel} · ${formatIDR(row.value)}`}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <span
                    className={cn(
                      'numeric mb-1.5 hidden text-[10px] font-semibold sm:block',
                      row.highlighted ? 'text-forest-700' : 'text-muted',
                    )}
                  >
                    {formatDecimal(row.valueJt)}
                  </span>
                  <div
                    className={cn(
                      'w-full max-w-[34px] rounded-t-[6px] rounded-b-[3px] transition-colors sm:rounded-t-[8px]',
                      row.highlighted
                        ? 'bg-forest-700 shadow-[0_8px_16px_rgba(13,53,33,0.18)]'
                        : 'bg-[#cfe0d5] group-hover:bg-[#b5d3c0]',
                    )}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-2 flex items-start justify-between gap-1 sm:gap-2">
          {trend.map((row) => (
            <span
              key={row.key}
              className={cn(
                'flex-1 text-center text-[9.5px] leading-4 sm:text-[10.5px]',
                row.highlighted ? 'font-semibold text-ink' : 'font-medium text-muted',
              )}
            >
              {row.label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3.5 text-[11px] text-muted">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5 shrink-0 text-forest-600" aria-hidden="true" />
          <span>
            {tr('Bulan terpilih', 'Selected month')}{' '}
            <span className="font-semibold text-ink">{selected ? selected.longLabel : '—'}</span>
            {selected ? (
              <>
                {' · '}
                <span className="numeric font-semibold text-ink">{formatJt(selected.valueJt)}</span>
              </>
            ) : null}
          </span>
        </span>
        <span>
          {tr('Tertinggi', 'Peak')} <span className="font-semibold text-ink">{peak.longLabel}</span>
        </span>
        <span className="sm:ml-auto">
          {tr('Total 12 bulan', '12-month total')}{' '}
          <span className="numeric font-semibold text-ink">{formatJt(total / 1_000_000)}</span>
        </span>
      </div>
    </Card>
  );
}
