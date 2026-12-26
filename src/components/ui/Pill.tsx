import type { ReactNode } from 'react';
import { membershipTierLabel, paymentStatusLabel, stageLabel, statusGroupLabel, transferStatusLabel } from '@/i18n/domain-labels';
import { useI18n } from '@/i18n/useI18n';
import { cn } from '@/lib/cn';
import { STAGE_TONE } from '@/lib/labels';
import type { MembershipTier, PaymentStatus, ProductionStage, TransferStatus } from '@/types/domain';

export type PillTone = 'neutral' | 'forest' | 'success' | 'amber' | 'danger' | 'info' | 'muted' | 'gold' | 'silver' | 'dark';

const TONES: Record<PillTone, string> = {
  neutral: 'bg-chip text-ink-2',
  forest: 'bg-tint text-forest-600',
  success: 'bg-[#def3e4] text-[#165736]',
  amber: 'bg-amber-bg text-amber-ink',
  danger: 'bg-danger-bg text-danger-ink',
  info: 'bg-info-bg text-info-ink',
  muted: 'bg-[#eef0ee] text-muted',
  gold: 'bg-[#fbf1d9] text-[#8a6414]',
  silver: 'bg-[#edf0f3] text-[#4c5a66]',
  dark: 'bg-forest-800 text-white',
};

export function Pill({
  tone = 'neutral',
  children,
  className,
  dot = false,
}: {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[10.5px] leading-none font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const STAGE_PILL_TONE: Record<string, PillTone> = {
  info: 'info',
  forest: 'forest',
  amber: 'amber',
  muted: 'muted',
  success: 'success',
};

export function StagePill({ stage, className }: { stage: ProductionStage | 'Awaiting payment'; className?: string }) {
  const { locale } = useI18n();
  if (stage === 'Awaiting payment') return <Pill tone="amber" className={className}>{statusGroupLabel('Awaiting payment', locale)}</Pill>;
  if (stage === 'Completed') return <Pill tone="muted" className={className}>{stageLabel('Completed', locale)}</Pill>;
  const tone = STAGE_PILL_TONE[STAGE_TONE[stage]] ?? 'forest';
  return <Pill tone={tone} className={className}>{stageLabel(stage, locale)}</Pill>;
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const { locale } = useI18n();
  return <Pill tone={status === 'Paid' ? 'success' : 'amber'}>{paymentStatusLabel(status, locale)}</Pill>;
}

export function TransferPill({ status }: { status: TransferStatus }) {
  const { locale } = useI18n();
  const tone: Record<TransferStatus, PillTone> = { Pending: 'amber', Approved: 'info', Received: 'success', Rejected: 'danger' };
  return <Pill tone={tone[status]}>{transferStatusLabel(status, locale)}</Pill>;
}

export function TierPill({ tier, short = false }: { tier: MembershipTier; short?: boolean }) {
  const { locale, isId } = useI18n();
  const tone: Record<MembershipTier, PillTone> = {
    'Gold member': 'gold',
    'Silver member': 'silver',
    Member: 'forest',
    'Basic member': 'neutral',
    'Non-member': 'muted',
  };
  const label = short
    ? tier
        .replace(' member', '')
        .replace('Non-member', isId ? 'Non-member' : 'Walk-in')
    : membershipTierLabel(tier, locale);
  return <Pill tone={tone[tier]}>{label}</Pill>;
}
