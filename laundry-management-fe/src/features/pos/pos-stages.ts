import { getLocale, type Locale } from '@/i18n/locale';
import type { ProductionStage } from '@/types/domain';

/**
 * POS revision stage board. The till shows six simple stages — Dalam Proses, Mencuci, Setrika,
 * Packing, Diambil, Selesai — mapped onto the shared production stages used by Owner reports.
 */
export const POS_STAGES = ['In Process', 'Washing', 'Ironing', 'Packing', 'Picked up', 'Completed'] as const;

export type PosStage = (typeof POS_STAGES)[number];

/** Canonical order stage written when a POS user picks one of the six stages. */
export const POS_STAGE_CANONICAL: Record<PosStage, ProductionStage> = {
  'In Process': 'Received',
  Washing: 'Washing',
  Ironing: 'Ironing',
  Packing: 'Packing',
  'Picked up': 'Ready for pickup',
  Completed: 'Completed',
};

const STAGE_TO_POS: Record<ProductionStage, PosStage> = {
  Received: 'In Process',
  Sorting: 'In Process',
  Washing: 'Washing',
  Drying: 'Washing',
  Ironing: 'Ironing',
  Packing: 'Packing',
  'Ready for pickup': 'Picked up',
  Completed: 'Completed',
};

const POS_STAGE_ID: Record<PosStage, string> = {
  'In Process': 'Dalam Proses',
  Washing: 'Mencuci',
  Ironing: 'Setrika',
  Packing: 'Packing',
  'Picked up': 'Diambil',
  Completed: 'Selesai',
};

const POS_STAGE_TONE: Record<PosStage, 'info' | 'forest' | 'amber' | 'success'> = {
  'In Process': 'info',
  Washing: 'forest',
  Ironing: 'forest',
  Packing: 'amber',
  'Picked up': 'amber',
  Completed: 'success',
};

/** Map any stored production stage (including legacy Sorting / Drying) to its POS board stage. */
export function posStageOf(stage: ProductionStage): PosStage {
  return STAGE_TO_POS[stage];
}

export function posStageLabel(stage: PosStage, locale: Locale = getLocale()): string {
  return locale === 'id' ? POS_STAGE_ID[stage] : stage;
}

export function posStageTone(stage: PosStage): 'info' | 'forest' | 'amber' | 'success' {
  return POS_STAGE_TONE[stage];
}

/** 0-based position of an order's stage on the POS board (0 = Dalam Proses … 5 = Selesai). */
export function posStageIndex(stage: ProductionStage): number {
  return POS_STAGES.indexOf(posStageOf(stage));
}

/** Order stage values the POS stage picker is allowed to write. */
export const POS_WRITABLE_STAGES: ProductionStage[] = POS_STAGES.map((stage) => POS_STAGE_CANONICAL[stage]);
