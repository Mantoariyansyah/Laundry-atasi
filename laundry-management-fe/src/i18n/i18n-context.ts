import { createContext } from 'react';
import type { Locale } from './locale';

export interface I18nContextValue {
  locale: Locale;
  isId: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  tr: (idText: string, enText: string) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);
