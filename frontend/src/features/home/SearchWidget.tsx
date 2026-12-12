import { ArrowLeftRight, Calendar, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

export function SearchWidget() {
  const { t } = useTranslation();
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState(todayInBogota());
  const [notice, setNotice] = useState('');

  function swapAirports() {
    setOrigin(destination);
    setDestination(origin);
  }

  return (
    <form
      className="rounded-3xl bg-white p-4 shadow-lg sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setNotice(t('widget.notice'));
      }}
    >
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('widget.tripType')}>
        <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white">
          {t('widget.oneWay')}
        </span>
        <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-muted">
          {t('widget.roundTrip')}
        </span>
        <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-muted">
          {t('widget.multi')}
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_11rem_9rem_auto] lg:items-end">
        <label className="block text-left">
          <span className="mb-1 block text-xs font-semibold text-muted">{t('widget.origin')}</span>
          <input
            value={origin}
            onChange={(event) => setOrigin(event.target.value)}
            placeholder={t('widget.placeholder')}
            className="w-full rounded-2xl border border-line px-3 py-3 text-sm outline-none focus:border-secondary"
            autoComplete="off"
          />
        </label>

        <button
          type="button"
          onClick={swapAirports}
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-line text-primary hover:border-secondary lg:mb-1"
          aria-label={t('widget.swap')}
        >
          <ArrowLeftRight size={16} />
        </button>

        <label className="block text-left">
          <span className="mb-1 block text-xs font-semibold text-muted">
            {t('widget.destination')}
          </span>
          <input
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder={t('widget.placeholder')}
            className="w-full rounded-2xl border border-line px-3 py-3 text-sm outline-none focus:border-secondary"
            autoComplete="off"
          />
        </label>

        <label className="block text-left">
          <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted">
            <Calendar size={12} aria-hidden="true" />
            {t('widget.departure')}
          </span>
          <input
            type="date"
            value={departureDate}
            min={todayInBogota()}
            onChange={(event) => setDepartureDate(event.target.value)}
            className="w-full rounded-2xl border border-line px-3 py-3 text-sm outline-none focus:border-secondary"
          />
        </label>

        <div className="block text-left">
          <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted">
            <Users size={12} aria-hidden="true" />
            {t('widget.passengers')}
          </span>
          <p className="rounded-2xl border border-line px-3 py-3 text-sm">{t('widget.oneAdult')}</p>
        </div>

        <Button type="submit" className="h-[46px] w-full lg:w-auto">
          <Search size={16} aria-hidden="true" />
          {t('widget.search')}
        </Button>
      </div>

      {notice ? (
        <p className="mt-3 text-sm text-muted" role="status">
          {notice}
        </p>
      ) : null}
    </form>
  );
}
