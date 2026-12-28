import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  count?: number | string;
}

/** Rounded filter pills used across POS & Owner lists (active = deep forest). */
export function FilterPills<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} role="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold whitespace-nowrap transition',
              active
                ? 'border-forest-800 bg-forest-800 text-white shadow-[0_4px_12px_rgba(13,53,33,0.22)]'
                : 'border-line-2 bg-surface text-ink-2 hover:border-sage-2 hover:bg-tint-2',
            )}
          >
            {item.label}
            {item.count !== undefined ? (
              <span className={cn('numeric text-[10.5px] font-semibold', active ? 'text-mint' : 'text-muted')}>{item.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Underline tabs used on Owner module sub-navigation (Inventory, Services, Employees). */
export function UnderlineTabs({
  items,
  className,
}: {
  items: { to: string; label: ReactNode; active: boolean; count?: number }[];
  className?: string;
}) {
  return (
    <div className={cn('no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto border-b border-line-2 px-1', className)}>
      {items.map((item) => (
        <TabLink key={item.to} {...item} />
      ))}
    </div>
  );
}

function TabLink({ to, label, active, count }: { to: string; label: ReactNode; active: boolean; count?: number }) {
  return (
    <Link
      to={to}
      className={cn(
        'relative inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-semibold whitespace-nowrap transition-colors',
        active ? 'text-forest-600' : 'text-muted hover:text-ink',
      )}
      aria-current={active ? 'page' : undefined}
    >
      {label}
      {count !== undefined ? <span className="numeric rounded-full bg-chip px-1.5 py-0.5 text-[10px] font-semibold text-muted">{count}</span> : null}
      {active ? <span className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-forest-600" aria-hidden="true" /> : null}
    </Link>
  );
}

/** Small segmented control (used in POS payment method strip and login role switch). */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  className,
  size = 'md',
}: {
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={cn('inline-flex items-center rounded-full border border-line-2 bg-chip p-1', className)} role="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              'inline-flex items-center justify-center rounded-full font-semibold transition',
              size === 'sm' ? 'h-7 px-3 text-[11px]' : 'h-9 px-4 text-xs',
              active ? 'bg-surface text-ink shadow-float' : 'text-muted hover:text-ink',
            )}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
