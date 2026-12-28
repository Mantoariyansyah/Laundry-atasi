import { useContext } from 'react';
import { BranchScopeContext, type BranchScopeValue } from '@/features/owner/scope/branch-scope-context';

export function useBranchScope(): BranchScopeValue {
  const context = useContext(BranchScopeContext);
  if (!context) throw new Error('useBranchScope must be used inside <BranchScopeProvider>');
  return context;
}
