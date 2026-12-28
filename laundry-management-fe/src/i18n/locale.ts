export type Locale = 'id' | 'en';

export const DEFAULT_LOCALE: Locale = 'id';
export const LOCALE_STORAGE_KEY = 'atasi.lang.v1';

type Listener = () => void;

const listeners = new Set<Listener>();

function isLocale(value: unknown): value is Locale {
  return value === 'id' || value === 'en';
}

function readInitialLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Ignore storage access errors.
  }
  return DEFAULT_LOCALE;
}

let currentLocale: Locale = readInitialLocale();

export function getLocale(): Locale {
  return currentLocale;
}

export function isIndonesian(locale: Locale = currentLocale): boolean {
  return locale === 'id';
}

export function intlLocale(locale: Locale = currentLocale): string {
  return locale === 'id' ? 'id-ID' : 'en-GB';
}

export function pickLocale<T>(idValue: T, enValue: T, locale: Locale = currentLocale): T {
  return locale === 'id' ? idValue : enValue;
}

export function setStoredLocale(next: Locale): void {
  if (next === currentLocale) return;
  currentLocale = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
    document.documentElement.lang = next;
  }
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
