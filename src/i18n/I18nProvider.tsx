import { useBusinessName } from '@/hooks/useBusinessName';
import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { I18nContext } from './i18n-context';
import { getLocale, setStoredLocale, subscribeLocale, type Locale } from './locale';

export function I18nProvider({ children }: { children: ReactNode }) {
  const name = useBusinessName();
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => 'id' as Locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title =
      locale === 'id' ? `${name} — Sistem Manajemen` : `${name} — Management System`;
  }, [locale, name]);

  const setLocale = useCallback((next: Locale) => {
    setStoredLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setStoredLocale(locale === 'id' ? 'en' : 'id');
  }, [locale]);

  const tr = useCallback(
    (idText: string, enText: string) => (locale === 'id' ? idText : enText),
    [locale],
  );

  const value = useMemo(
    () => ({
      locale,
      isId: locale === 'id',
      setLocale,
      toggleLocale,
      tr,
    }),
    [locale, setLocale, toggleLocale, tr],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
