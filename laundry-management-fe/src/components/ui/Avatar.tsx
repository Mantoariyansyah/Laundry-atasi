import { avatarTone } from '@/lib/format';
import { cn } from '@/lib/cn';

const SIZES = {
  xs: 'h-7 w-7 text-[9.5px]',
  sm: 'h-8 w-8 text-[10px]',
  md: 'h-10 w-10 text-[11.5px]',
  lg: 'h-12 w-12 text-[13px]',
  xl: 'h-16 w-16 text-[18px]',
} as const;

export type AvatarSize = keyof typeof SIZES;

export function Avatar({
  name,
  size = 'md',
  tone = 'auto',
  className,
}: {
  name: string;
  size?: AvatarSize;
  tone?: 'auto' | 'staff' | 'owner' | 'mint';
  className?: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const palette =
    tone === 'staff' || tone === 'mint'
      ? { bg: '#cdeccf', fg: '#165736' }
      : tone === 'owner'
        ? { bg: '#f6e3b4', fg: '#7a5a12' }
        : avatarTone(name);
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-[0.01em]', SIZES[size], className)}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
    >
      {initials}
    </span>
  );
}
