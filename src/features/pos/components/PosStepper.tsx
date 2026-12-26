import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { usePosDraft } from '@/hooks/usePosDraft';

export type PosStep = 1 | 2 | 3 | 4;

type StepTarget = '/pos/new/customer' | '/pos/new/services' | '/pos/new/payment';

export function PosStepper({ active }: { active: PosStep }) {
  const { tr } = useI18n();
  const { state } = usePosDraft();
  const steps: { step: PosStep; title: string; subtitle: string; to: StepTarget | null }[] = [
    { step: 1, title: tr('Pelanggan', 'Customer'), subtitle: tr('Untuk siapa?', 'Who is it for?'), to: '/pos/new/customer' },
    { step: 2, title: tr('Layanan', 'Services'), subtitle: tr('Pilih & atur jumlah', 'Pick & set quantity'), to: '/pos/new/services' },
    { step: 3, title: tr('Pembayaran', 'Payment'), subtitle: tr('Tinjau & bayar', 'Review & pay'), to: '/pos/new/payment' },
    { step: 4, title: tr('Struk', 'Receipt'), subtitle: tr('Cetak & kirim', 'Print & send'), to: null },
  ];
  const hasCustomer = Boolean(state.customerId) || state.walkIn;
  const canVisit = (step: PosStep) =>
    step === 1 || (step === 2 && hasCustomer) || (step === 3 && hasCustomer && state.items.length > 0);

  return (
    <div className="grid gap-3 rounded-[22px] border border-line bg-surface px-4 py-4 shadow-card sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:px-2">
      {steps.map((item) => {
        const done = item.step < active;
        const current = item.step === active;
        const clickable = done && canVisit(item.step) && item.to !== null;
        const body = (
          <div className="flex items-center gap-3 px-2 py-1">
            <span
              className={cn(
                'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold',
                current ? 'bg-forest text-white shadow-[0_4px_10px_rgba(29,115,71,0.28)]' : done ? 'bg-tint text-forest-600' : 'bg-chip text-muted',
              )}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={2.4} /> : item.step}
            </span>
            <div className="min-w-0">
              <p className={cn('text-[12px] leading-4 font-semibold', current || done ? 'text-ink' : 'text-muted')}>{item.title}</p>
              <p className={cn('mt-0.5 text-[10.5px] leading-4', current ? 'text-forest-600' : 'text-muted')}>{item.subtitle}</p>
            </div>
          </div>
        );
        return (
          <div key={item.step} className={cn('relative lg:px-3', item.step > 1 && 'lg:border-l lg:border-line')}>
            {clickable && item.to ? (
              <Link to={item.to} className="block rounded-[16px] transition hover:bg-tint-2">
                {body}
              </Link>
            ) : (
              body
            )}
          </div>
        );
      })}
    </div>
  );
}
