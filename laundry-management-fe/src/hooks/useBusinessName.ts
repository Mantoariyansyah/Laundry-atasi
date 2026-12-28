import { useSyncExternalStore } from 'react';
import { BRAND } from '@/lib/clock';

const key = 'atasi.businessName.v1';
export function businessName() {
  return window.localStorage.getItem(key) || BRAND.name;
}
export function saveBusinessName(name: string) {
  window.localStorage.setItem(key, name);
  window.dispatchEvent(new Event(key));
}
function subscribe(listener: () => void) {
  window.addEventListener(key, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(key, listener);
    window.removeEventListener('storage', listener);
  };
}
export function useBusinessName() {
  return useSyncExternalStore(subscribe, businessName, () => BRAND.name);
}
