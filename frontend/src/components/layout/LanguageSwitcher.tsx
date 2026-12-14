import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { locales, setLocale, type Locale } from '@/i18n';

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex items-center gap-2" role="group" aria-label={t('language.label')}>
      {locales.map((locale) => {
        const active = i18n.language === locale;
        return (
          <button
            key={locale}
            type="button"
            aria-pressed={active}
            aria-label={t(`language.${locale}`)}
            title={t(`language.${locale}`)}
            onClick={() => setLocale(locale as Locale)}
            className={`flex h-8 w-8 items-center justify-center rounded-full ${
              active
                ? 'ring-2 ring-primary ring-offset-2'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <Flag locale={locale as Locale} />
          </button>
        );
      })}
    </div>
  );
}

function Flag({ locale }: { locale: Locale }) {
  if (locale === 'es') return <ColombiaFlag />;
  if (locale === 'en') return <UnitedStatesFlag />;
  return <BrazilFlag />;
}

function ColombiaFlag() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="24" height="12" fill="#FCD116" />
        <rect y="12" width="24" height="6" fill="#003893" />
        <rect y="18" width="24" height="6" fill="#CE1126" />
      </g>
    </svg>
  );
}

function UnitedStatesFlag() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="24" height="24" fill="#B22234" />
        <rect y="1.8" width="24" height="1.85" fill="#fff" />
        <rect y="5.5" width="24" height="1.85" fill="#fff" />
        <rect y="9.2" width="24" height="1.85" fill="#fff" />
        <rect y="12.9" width="24" height="1.85" fill="#fff" />
        <rect y="16.6" width="24" height="1.85" fill="#fff" />
        <rect y="20.3" width="24" height="1.85" fill="#fff" />
        <rect width="11" height="12.9" fill="#3C3B6E" />
      </g>
    </svg>
  );
}

function BrazilFlag() {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <clipPath id={id}>
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="24" height="24" fill="#009B3A" />
        <polygon points="12,3.5 21,12 12,20.5 3,12" fill="#FEDD00" />
        <circle cx="12" cy="12" r="4.2" fill="#002776" />
      </g>
    </svg>
  );
}
