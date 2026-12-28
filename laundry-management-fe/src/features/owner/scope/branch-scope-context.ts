import { createContext } from 'react';
import type { Branch } from '@/types/domain';

export interface BranchScopeValue {
  scope: string;
  setScope: (scope: string) => void;
  branches: Branch[];
  scopeLabel: string;
  branchName: (code: string) => string;
}

export const BranchScopeContext = createContext<BranchScopeValue | null>(null);
export const SCOPE_STORAGE_KEY = 'atasi.scope.v1';
