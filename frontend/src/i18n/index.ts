import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/i18n/messages/en.json';
import es from '@/i18n/messages/es.json';
import pt from '@/i18n/messages/pt.json';

export const locales = ['es', 'en', 'pt'] as const;
export type Locale = (typeof locales)[number];

const STORAGE_KEY = 'skynova.locale';

function isLocale(value: string | null): value is Locale {
  return value === 'es' || value === 'en' || value === 'pt';
}

function initialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  return isLocale(stored) ? stored : 'es';
}

void i18n.use(initReactI18next).init({
  resources: {
    es: { translation: es },
    en: { translation: en },
    pt: { translation: pt },
  },
  lng: initialLocale(),
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language;
});

document.documentElement.lang = i18n.language;

export function setLocale(locale: Locale): void {
  localStorage.setItem(STORAGE_KEY, locale);
  void i18n.changeLanguage(locale);
}

export default i18n;
