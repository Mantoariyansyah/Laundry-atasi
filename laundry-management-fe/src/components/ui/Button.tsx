import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'soft' | 'danger' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'icon-sm';

export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', full = false, className?: string): string {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'gradient-forest text-white shadow-[0_8px_18px_rgba(13,53,33,0.22)] hover:brightness-110 active:brightness-95 border border-transparent',
    secondary: 'bg-surface border border-line-2 text-ink hover:bg-chip active:bg-sage/60',
    outline: 'bg-surface border border-[#2b352e] text-ink hover:bg-chip active:bg-sage/60',
    ghost: 'bg-transparent text-ink-2 hover:bg-chip hover:text-ink',
    soft: 'bg-tint text-forest-600 hover:bg-sage border border-transparent',
    danger: 'bg-danger-ink text-white hover:brightness-95 border border-transparent',
    dark: 'bg-forest-800 text-white hover:bg-forest-700 border border-transparent',
  };
  const sizes: Record<ButtonSize, string> = {
    sm: 'h-8 px-3 text-[11.5px] gap-1.5',
    md: 'h-10 px-4 text-xs gap-2',
    lg: 'h-12 px-6 text-[13px] gap-2',
    icon: 'h-10 w-10 p-0',
    'icon-sm': 'h-8 w-8 p-0',
  };
  return cn(
    'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-[filter,background-color,border-color,color] duration-150 select-none disabled:opacity-45 disabled:pointer-events-none',
    variant === 'ghost' || variant === 'soft' ? 'rounded-full' : 'rounded-full',
    variants[variant],
    sizes[size],
    full && 'w-full',
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  trailing?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  full = false,
  loading = false,
  icon,
  trailing,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, full, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent opacity-80"
        />
      ) : (
        icon
      )}
      {children}
      {trailing}
    </button>
  );
}
