import type { SessionUser } from '@/types/domain';

const SESSION_KEY = 'atasi.session.v1';

let cached: SessionUser | null | undefined;
const listeners = new Set<() => void>();

function readSession(): SessionUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionUser>;
    if (!parsed || (parsed.role !== 'owner' && parsed.role !== 'employee') || !parsed.id) return null;
    return parsed as SessionUser;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function getSession(): SessionUser | null {
  if (cached === undefined) cached = readSession();
  return cached;
}

export function setSession(user: SessionUser): void {
  cached = user;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {
    /* storage can be unavailable in private mode — the in-memory session still works */
  }
  emit();
}

export function clearSession(): void {
  cached = null;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  // Keep tabs in sync — signing out in one tab signs out the others too.
  const onStorage = (event: StorageEvent) => {
    if (event.key === SESSION_KEY || event.key === null) {
      cached = readSession();
      emit();
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}
