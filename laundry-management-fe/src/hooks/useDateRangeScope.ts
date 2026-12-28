import { useContext } from 'react';
import { DateRangeContext, type DateRangeScopeValue } from '@/features/owner/date-range/date-range-context';

export function useDateRangeScope(): DateRangeScopeValue {
  const context = useContext(DateRangeContext);
  if (!context) throw new Error('useDateRangeScope must be used inside <DateRangeScopeProvider>');
  return context;
}
