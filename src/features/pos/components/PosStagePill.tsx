import { Pill } from '@/components/ui';
import { posStageLabel, posStageOf, posStageTone } from '@/features/pos/pos-stages';
import { useI18n } from '@/i18n/useI18n';
import type { ProductionStage } from '@/types/domain';

/** Status pill using the POS revision stages: Dalam Proses, Mencuci, Setrika, Packing, Diambil, Selesai. */
export function PosStagePill({ stage, className }: { stage: ProductionStage; className?: string }) {
  const { locale } = useI18n();
  const posStage = posStageOf(stage);
  return (
    <Pill tone={posStageTone(posStage)} className={className}>
      {posStageLabel(posStage, locale)}
    </Pill>
  );
}
