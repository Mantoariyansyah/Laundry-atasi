import { useContext } from 'react';
import { PosDraftContext, type PosDraftApi } from '@/features/pos/draft/pos-draft-context';

export function usePosDraft(): PosDraftApi {
  const context = useContext(PosDraftContext);
  if (!context) throw new Error('usePosDraft must be used inside <PosDraftProvider>');
  return context;
}
