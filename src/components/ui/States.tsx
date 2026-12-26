import { CircleAlert, Inbox, RefreshCw, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4 w-full', className)} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 py-2" aria-label="Loading" role="status">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-4">
          {Array.from({ length: cols }).map((__, colIndex) => (
            <Skeleton key={colIndex} className={cn('h-4', colIndex === 0 ? 'w-1/5' : 'flex-1')} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 lg:grid-cols-4', className)} role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-[20px] border border-line bg-surface p-4 shadow-card">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-7 w-32" />
          <Skeleton className="mt-3 h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-tint text-forest-600">
        {icon ?? <Inbox className="h-6 w-6" />}
      </span>
      <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">{description}</p> : null}
      {primaryAction || secondaryAction ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryAction}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  secondaryAction,
  className,
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  secondaryAction?: ReactNode;
  className?: string;
}) {
  const { tr } = useI18n();
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)} role="alert">
      <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-bg text-danger-ink">
        <TriangleAlert className="h-6 w-6" />
      </span>
      <span className="overline text-danger-ink">{tr('Perlu tindakan', 'Action needed')}</span>
      <h3 className="mt-1.5 text-[18px] font-semibold tracking-[-0.018em] text-ink">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">
        {description ??
          tr(
            'Data Anda aman — tidak ada yang ditagih atau diubah. Periksa koneksi Anda dan coba lagi.',
            'Your data is safe — nothing was charged or changed. Check your connection and try again.',
          )}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {onRetry ? (
          <Button variant="primary" onClick={onRetry} icon={<RefreshCw className="h-4 w-4" />}>
            {tr('Coba lagi', 'Try again')}
          </Button>
        ) : null}
        {secondaryAction}
      </div>
    </div>
  );
}

export function InlineError({ message, className }: { message: string; className?: string }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-2xl border border-danger-line bg-danger-bg/70 px-3.5 py-2.5 text-xs font-medium text-danger-ink', className)} role="alert">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
