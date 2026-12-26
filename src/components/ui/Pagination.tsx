import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function Pagination({
  page,
  total,
  pageSize,
  onChange,
  className,
}: {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  const pages = pageCount(total, pageSize);
  if (pages <= 1) return null;
  const windowStart = Math.max(1, Math.min(page - 1, pages - 2));
  const windowEnd = Math.min(pages, Math.max(page + 1, 3));
  const numbers: number[] = [];
  for (let i = windowStart; i <= windowEnd; i += 1) numbers.push(i);

  const circle =
    'inline-flex h-8 w-8 items-center justify-center rounded-full border text-[11.5px] font-semibold transition disabled:opacity-40 disabled:pointer-events-none';

  return (
    <nav className={cn('flex items-center gap-1.5', className)} aria-label="Pagination">
      <button
        type="button"
        aria-label="Previous page"
        className={cn(circle, 'border-line-2 bg-surface text-ink-2 hover:bg-chip')}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {numbers.map((number) => (
        <button
          key={number}
          type="button"
          aria-label={`Page ${number}`}
          aria-current={number === page ? 'page' : undefined}
          onClick={() => onChange(number)}
          className={cn(
            circle,
            number === page
              ? 'border-forest-800 bg-forest-800 text-white'
              : 'border-line-2 bg-surface text-ink-2 hover:bg-chip',
          )}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        aria-label="Next page"
        className={cn(circle, 'border-line-2 bg-surface text-ink-2 hover:bg-chip')}
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
