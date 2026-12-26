import { useSyncExternalStore } from 'react';

export const BUSINESS_LOGO_STORAGE_KEY = 'atasi.business.logo.v1';

export function businessLogo(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(BUSINESS_LOGO_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveBusinessLogo(dataUrl: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (dataUrl) window.localStorage.setItem(BUSINESS_LOGO_STORAGE_KEY, dataUrl);
    else window.localStorage.removeItem(BUSINESS_LOGO_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new Event(BUSINESS_LOGO_STORAGE_KEY));
}

function subscribe(listener: () => void) {
  window.addEventListener(BUSINESS_LOGO_STORAGE_KEY, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(BUSINESS_LOGO_STORAGE_KEY, listener);
    window.removeEventListener('storage', listener);
  };
}

export function useBusinessLogo(): string | null {
  return useSyncExternalStore(subscribe, businessLogo, () => null);
}
