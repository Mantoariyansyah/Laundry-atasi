import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface KpiItem {
  label: string;
  value: string;
  hint?: ReactNode;
  hintTone?: 'forest' | 'amber' | 'muted' | 'danger' | 'ink';
}

const HINT_TONES: Record<NonNullable<KpiItem['hintTone']>, string> = {
  forest: 'text-forest-600',
  amber: 'text-amber-ink',
  muted: 'text-muted',
  danger: 'text-danger-ink',
  ink: 'text-ink-2',
};

/**
 * Owner KPI strip: one divided white card on desktop, individual floating cards in a 2-column grid on mobile
 * (matches O01 desktop and R01 mobile in the design).
 */
export function KpiStrip({ items, className, columns }: { items: KpiItem[]; className?: string; columns?: 4 | 5 | 6 }) {
  const colClass = columns === 4 ? 'xl:grid-cols-4' : columns === 6 ? 'xl:grid-cols-6' : columns === 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-7';
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-3 xl:grid',
        colClass,
        'xl:gap-0 xl:overflow-hidden xl:rounded-[22px] xl:border xl:border-line xl:bg-surface xl:shadow-card',
        className,
      )}
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            'min-w-0 rounded-[18px] border border-line bg-surface px-4 py-3.5 shadow-float',
            'xl:rounded-none xl:border-0 xl:border-l xl:border-line xl:px-5 xl:py-4 xl:shadow-none',
            index === 0 && 'xl:border-l-0',
            index === items.length - 1 && items.length % 2 === 1 && 'col-span-2 xl:col-span-1',
          )}
        >
          <p className="truncate text-[11px] leading-4 font-medium text-muted">{item.label}</p>
          <p className="mt-1.5 text-[18px] leading-7 font-semibold tracking-[-0.03em] whitespace-nowrap text-ink sm:text-[21px] xl:text-[22px]">{item.value}</p>
          {item.hint ? (
            <p className={cn('mt-2 truncate text-[10.5px] leading-4 font-semibold', HINT_TONES[item.hintTone ?? 'forest'])}>{item.hint}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function MiniStat({ label, value, hint, tone = 'forest' }: { label: string; value: string; hint?: string; tone?: 'forest' | 'amber' | 'muted' | 'danger' }) {
  return (
    <div className="min-w-0">
      <p className="overline">{label}</p>
      <p className="mt-1.5 text-[22px] leading-7 font-semibold tracking-[-0.03em] text-ink">{value}</p>
      {hint ? <p className={cn('mt-1 text-[11px] font-medium', HINT_TONES[tone])}>{hint}</p> : null}
    </div>
  );
}

export function ProgressBar({ value, className, tone = 'forest' }: { value: number; className?: string; tone?: 'forest' | 'mint' | 'amber' | 'light' }) {
  const tones = { forest: 'bg-forest', mint: 'bg-mint', amber: 'bg-amber-ink', light: 'bg-white/85' };
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-[#edf0ee]', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
