import { useTranslation } from 'react-i18next';
import { locales, setLocale, type Locale } from '@/i18n';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex items-center gap-1" role="group" aria-label={t('language.label')}>
      {locales.map((locale) => {
        const active = i18n.language === locale;
        return (
          <button
            key={locale}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(locale as Locale)}
            className={`rounded-full px-2 py-1 text-xs font-semibold uppercase ${
              active ? 'bg-white text-primary' : 'text-white/80 hover:text-white'
            }`}
          >
            {locale}
          </button>
        );
      })}
    </div>
  );
}
