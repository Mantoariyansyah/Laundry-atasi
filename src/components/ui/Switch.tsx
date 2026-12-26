import { cn } from '@/lib/cn';

export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
  description,
  bare = false,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  /** Render only the toggle control, for rows that already show their own label and description. */
  bare?: boolean;
  className?: string;
}) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-45',
        checked ? 'bg-forest-600' : 'bg-[#d3d9d5]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-block h-4 w-4 rounded-full bg-white shadow-[0_1px_4px_rgba(19,26,21,0.25)] transition-transform duration-150',
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]',
        )}
      />
    </button>
  );

  if (bare || (!label && !description)) return <span className={className}>{control}</span>;

  return (
    <div className={cn('flex items-center justify-between gap-4 py-3.5', className)}>
      <div className="min-w-0">
        {label ? (
          <p className={cn('text-[12.5px] leading-[18px] font-medium transition-colors', checked ? 'text-ink' : 'text-muted')}>{label}</p>
        ) : null}
        {description ? <p className="mt-0.5 text-[11px] leading-4 text-muted">{description}</p> : null}
      </div>
      {control}
    </div>
  );
}
