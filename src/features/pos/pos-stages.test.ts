import { describe, expect, it } from 'vitest';
import {
  POS_STAGES,
  POS_STAGE_CANONICAL,
  POS_WRITABLE_STAGES,
  posStageIndex,
  posStageLabel,
  posStageOf,
  posStageTone,
} from '@/features/pos/pos-stages';
import type { ProductionStage } from '@/types/domain';

describe('POS stage board', () => {
  it('lists the six till stages in flow order', () => {
    expect([...POS_STAGES]).toEqual(['In Process', 'Washing', 'Ironing', 'Packing', 'Picked up', 'Completed']);
    expect(POS_WRITABLE_STAGES).toEqual(['Received', 'Washing', 'Ironing', 'Packing', 'Ready for pickup', 'Completed']);
  });

  it('maps every stored production stage to a POS stage', () => {
    const expected: Record<ProductionStage, string> = {
      Received: 'In Process',
      Sorting: 'In Process',
      Washing: 'Washing',
      Drying: 'Washing',
      Ironing: 'Ironing',
      Packing: 'Packing',
      'Ready for pickup': 'Picked up',
      Completed: 'Completed',
    };
    for (const [stage, posStage] of Object.entries(expected)) {
      expect(posStageOf(stage as ProductionStage)).toBe(posStage);
    }
  });

  it('uses the canonical stage as the single source of truth for each POS stage', () => {
    for (const posStage of POS_STAGES) {
      expect(posStageOf(POS_STAGE_CANONICAL[posStage])).toBe(posStage);
    }
    expect(POS_STAGE_CANONICAL['In Process']).toBe('Received');
    expect(POS_STAGE_CANONICAL['Picked up']).toBe('Ready for pickup');
  });

  it('labels stages in Indonesian and English', () => {
    expect(posStageLabel('In Process', 'id')).toBe('Dalam Proses');
    expect(posStageLabel('Washing', 'id')).toBe('Mencuci');
    expect(posStageLabel('Ironing', 'id')).toBe('Setrika');
    expect(posStageLabel('Packing', 'id')).toBe('Packing');
    expect(posStageLabel('Picked up', 'id')).toBe('Diambil');
    expect(posStageLabel('Completed', 'id')).toBe('Selesai');

    expect(posStageLabel('In Process', 'en')).toBe('In Process');
    expect(posStageLabel('Washing', 'en')).toBe('Washing');
    expect(posStageLabel('Ironing', 'en')).toBe('Ironing');
    expect(posStageLabel('Picked up', 'en')).toBe('Picked up');
    expect(posStageLabel('Completed', 'en')).toBe('Completed');
  });

  it('returns 0-based progress positions, collapsing legacy stages', () => {
    expect(posStageIndex('Received')).toBe(0);
    expect(posStageIndex('Sorting')).toBe(0);
    expect(posStageIndex('Washing')).toBe(1);
    expect(posStageIndex('Drying')).toBe(1);
    expect(posStageIndex('Ironing')).toBe(2);
    expect(posStageIndex('Packing')).toBe(3);
    expect(posStageIndex('Ready for pickup')).toBe(4);
    expect(posStageIndex('Completed')).toBe(5);
  });

  it('keeps the pill tone progression from in-process to completed', () => {
    expect(posStageTone('In Process')).toBe('info');
    expect(posStageTone('Washing')).toBe('forest');
    expect(posStageTone('Ironing')).toBe('forest');
    expect(posStageTone('Packing')).toBe('amber');
    expect(posStageTone('Picked up')).toBe('amber');
    expect(posStageTone('Completed')).toBe('success');
  });
});
