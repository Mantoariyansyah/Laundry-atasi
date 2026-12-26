import { describe, expect, it } from 'vitest';
import {
  attendanceStats,
  scheduledDateLabel,
  shiftRange,
  shortBranchLabel,
  statusTone,
} from '@/features/owner/employee-helpers';
import type { Employee } from '@/types/domain';

function employee(id: string, todayStatus: Employee['todayStatus']): Employee {
  return {
    id,
    name: `Staff ${id}`,
    email: `${id.toLowerCase()}@atasilaundry.id`,
    phone: '+62 812-0000-0000',
    branchCode: 'KMG',
    role: 'Laundry Operator',
    shift: 'Morning · 08:00–16:00',
    joined: '2024-01-01',
    todayStatus,
    clockIn: todayStatus === 'On leave' ? null : '07:55',
  };
}

describe('attendanceStats', () => {
  it('returns zeroed percentages for an empty team', () => {
    expect(attendanceStats([])).toEqual({
      total: 0,
      attending: 0,
      onTime: 0,
      late: 0,
      onLeave: 0,
      attendancePct: 0,
      onTimePct: 0,
      latePct: 0,
      onLeavePct: 0,
    });
  });

  it('counts on-time, late and on-leave employees and computes shares', () => {
    const stats = attendanceStats([
      employee('KMG-001', 'Present'),
      employee('KMG-002', 'Present'),
      employee('KMG-003', 'Late'),
      employee('KMG-004', 'On leave'),
    ]);
    expect(stats.total).toBe(4);
    expect(stats.attending).toBe(3);
    expect(stats.onTime).toBe(2);
    expect(stats.late).toBe(1);
    expect(stats.onLeave).toBe(1);
    expect(stats.attendancePct).toBe(75);
    expect(stats.onTimePct).toBe(50);
    expect(stats.latePct).toBe(25);
    expect(stats.onLeavePct).toBe(25);
  });

  it('rounds the attendance percentage to a whole number', () => {
    const stats = attendanceStats([
      employee('DGO-001', 'Present'),
      employee('DGO-002', 'Present'),
      employee('DGO-003', 'On leave'),
    ]);
    expect(stats.attendancePct).toBe(67);
    expect(stats.onTimePct).toBeCloseTo(66.6667, 3);
  });
});

describe('employee label helpers', () => {
  it('extracts the clock range from a shift label', () => {
    expect(shiftRange('Morning · 08:00–16:00')).toBe('08:00–16:00');
    expect(shiftRange('Afternoon · 16:00–00:00')).toBe('16:00–00:00');
    expect(shiftRange('Flexible')).toBe('Flexible');
  });

  it('drops the "Atasi " prefix for compact branch labels', () => {
    expect(shortBranchLabel('Atasi Kemang')).toBe('Kemang');
    expect(shortBranchLabel('Atasi Kelapa Gading')).toBe('Kelapa Gading');
    expect(shortBranchLabel('Kemang')).toBe('Kemang');
  });

  it('maps attendance status to pill tones', () => {
    expect(statusTone('Present')).toBe('success');
    expect(statusTone('Late')).toBe('amber');
    expect(statusTone('On leave')).toBe('muted');
  });

  it('anchors date-only payroll dates to Jakarta midnight', () => {
    expect(scheduledDateLabel('2026-12-28')).toBe('2026-12-28T00:00:00+07:00');
  });
});
