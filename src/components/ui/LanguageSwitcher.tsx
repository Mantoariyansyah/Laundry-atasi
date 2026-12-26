import { Globe } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { Locale } from '@/i18n/locale';
import { cn } from '@/lib/cn';

const OPTIONS: { value: Locale; label: string; title: string }[] = [
  { value: 'id', label: 'ID', title: 'Bahasa Indonesia' },
  { value: 'en', label: 'EN', title: 'English' },
];

export function LanguageSwitcher({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { locale, setLocale, tr } = useI18n();

  return (
    <div
      role="group"
      aria-label={tr('Pilih bahasa', 'Select language')}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full border border-line-2 bg-surface p-1 shadow-float',
        compact && 'h-9',
        className,
      )}
    >
      {!compact ? (
        <span className="inline-flex h-full items-center pl-2 pr-1 text-muted" aria-hidden="true">
          <Globe className="h-3.5 w-3.5" />
        </span>
      ) : null}
      {OPTIONS.map((option) => {
        const active = locale === option.value;
        return (
          <button
            key={option.value}
            type="button"
            title={option.title}
            aria-pressed={active}
            onClick={() => setLocale(option.value)}
            className={cn(
              'inline-flex h-full items-center justify-center rounded-full px-2.5 text-[10.5px] font-semibold tracking-[0.02em] transition-colors',
              active
                ? 'bg-tint text-forest-600'
                : 'text-muted hover:bg-chip hover:text-ink',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
