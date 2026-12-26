import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BranchScopeContext, SCOPE_STORAGE_KEY, type BranchScopeValue } from './branch-scope-context';
import { catalogApi } from '@/services/catalog.service';

/** Global Owner branch filter ("All 8 branches" or a single outlet) shared by dashboards and lists. */
export function BranchScopeProvider({ children }: { children: ReactNode }) {
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: catalogApi.branches });
  const [scope, setScopeState] = useState<string>(() => {
    if (typeof window === 'undefined') return 'ALL';
    return window.localStorage.getItem(SCOPE_STORAGE_KEY) ?? 'ALL';
  });

  const setScope = useCallback(
    (next: string) => {
      setScopeState(next);
      try {
        window.localStorage.setItem(SCOPE_STORAGE_KEY, next);
      } catch {
        /* ignore quota / private mode errors */
      }
    },
    [],
  );

  const value = useMemo<BranchScopeValue>(() => {
    const active = scope !== 'ALL' && branches.some((branch) => branch.code === scope) ? scope : scope === 'ALL' ? 'ALL' : 'ALL';
    const selected = branches.find((branch) => branch.code === active);
    return {
      scope: active,
      setScope,
      branches,
      scopeLabel: active === 'ALL' ? `All ${branches.length || 8} branches` : (selected?.name ?? active),
      branchName: (code: string) => branches.find((branch) => branch.code === code)?.name ?? code,
    };
  }, [scope, branches, setScope]);

  return <BranchScopeContext.Provider value={value}>{children}</BranchScopeContext.Provider>;
}
