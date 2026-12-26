import { Pill } from '@/components/ui';
import { statusTone } from '@/features/owner/employee-helpers';
import { employeeStatusLabel } from '@/i18n/domain-labels';
import { useI18n } from '@/i18n/useI18n';
import type { Employee } from '@/types/domain';

export function EmployeeStatusPill({ status }: { status: Employee['todayStatus'] }) {
  const { locale } = useI18n();
  return <Pill tone={statusTone(status)}>{employeeStatusLabel(status, locale)}</Pill>;
}
