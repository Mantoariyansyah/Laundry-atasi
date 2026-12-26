import { useBusinessLogo } from '@/hooks/useBusinessLogo';
import { useBusinessName } from '@/hooks/useBusinessName';
import { cn } from '@/lib/cn';

/** Atasi brand mark: custom uploaded logo if set, otherwise the default water droplet mark. */
export function BrandMark({ size = 36, className, tone = 'forest' }: { size?: number; className?: string; tone?: 'forest' | 'light' }) {
  const light = tone === 'light';
  const logo = useBusinessLogo();
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[12px]',
        logo
          ? 'border border-line bg-surface shadow-[0_5px_12px_rgba(13,53,33,0.12)]'
          : light
            ? 'bg-white/12 ring-1 ring-white/20'
            : 'gradient-forest shadow-[0_5px_12px_rgba(13,53,33,0.22)]',
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {logo ? (
        <img src={logo} alt="" className="h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
          <path
            d="M12 2.6c3.7 4.2 6.4 7.6 6.4 11.1a6.4 6.4 0 1 1-12.8 0c0-3.5 2.7-6.9 6.4-11.1Z"
            fill="#ffffff"
          />
          <path d="M8.6 13.6c1.9-.2 3.5-1.1 4.6-2.6" stroke="#1D7347" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="14.7" cy="14.6" r="1.25" fill="#B9E6CB" />
        </svg>
      )}
    </span>
  );
}

export function BrandLockup({
  size = 36,
  subtitle = 'Owner Management',
  tone = 'forest',
  className,
}: {
  size?: number;
  subtitle?: string;
  tone?: 'forest' | 'light';
  className?: string;
}) {
  const name = useBusinessName();
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <BrandMark size={size} tone={tone} />
      <div className="min-w-0 leading-tight">
        <p className={cn('truncate text-[14px] font-bold tracking-[-0.02em]', tone === 'light' ? 'text-white' : 'text-ink')}>{name}</p>
        <p className={cn('truncate text-[10px] font-medium', tone === 'light' ? 'text-mint' : 'text-muted')}>{subtitle}</p>
      </div>
    </div>
  );
}
