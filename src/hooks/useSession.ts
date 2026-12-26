import { useSyncExternalStore } from 'react';
import { getSession, subscribeSession } from '@/lib/session';
import type { SessionUser } from '@/types/domain';

/** Reactive view of the persisted session (localStorage) shared by every shell and guard. */
export function useSession(): SessionUser | null {
  return useSyncExternalStore(subscribeSession, getSession, () => null);
}
