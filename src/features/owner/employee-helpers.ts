import type { Employee } from '@/types/domain';

export interface AttendanceStats {
  total: number;
  /** Employees who clocked in today (on time + late). */
  attending: number;
  onTime: number;
  late: number;
  onLeave: number;
  attendancePct: number;
  onTimePct: number;
  latePct: number;
  onLeavePct: number;
}

/** Attendance figures shared by the Employee directory and Attendance & Payroll pages. */
export function attendanceStats(employees: Employee[]): AttendanceStats {
  const total = employees.length;
  let onTime = 0;
  let late = 0;
  let onLeave = 0;
  for (const employee of employees) {
    if (employee.todayStatus === 'Present') onTime += 1;
    else if (employee.todayStatus === 'Late') late += 1;
    else onLeave += 1;
  }
  const attending = onTime + late;
  const pct = (part: number) => (total > 0 ? (part / total) * 100 : 0);
  return {
    total,
    attending,
    onTime,
    late,
    onLeave,
    attendancePct: total > 0 ? Math.round((attending / total) * 100) : 0,
    onTimePct: pct(onTime),
    latePct: pct(late),
    onLeavePct: pct(onLeave),
  };
}

/** "Morning · 08:00–16:00" → "08:00–16:00" */
export function shiftRange(shift: string): string {
  const part = shift.split('·')[1];
  return part ? part.trim() : shift;
}

export function shortBranchLabel(name: string): string {
  return name.replace('Atasi ', '');
}

export function statusTone(status: Employee['todayStatus']): 'success' | 'amber' | 'muted' {
  if (status === 'Present') return 'success';
  if (status === 'Late') return 'amber';
  return 'muted';
}

/** Payroll scheduledFor is a date-only string ("2026-12-28"); format it safely in Jakarta time. */
export function scheduledDateLabel(dateOnly: string): string {
  return `${dateOnly}T00:00:00+07:00`;
}
