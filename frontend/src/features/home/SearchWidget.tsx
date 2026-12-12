import { defaultSettings, type PlaceRecord } from '@skynova/shared';
import { ArrowLeftRight, Search } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { addCalendarDays } from '@/features/home/calendar';
import { DateField } from '@/features/home/DateField';
import { PassengerField } from '@/features/home/PassengerField';
import { emptyParty, type Party } from '@/features/home/party';
import { filterPlaces, loadPlaces, placeLabel } from '@/features/search/place-catalog';

function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

export function SearchWidget({
  draft,
  variant = 'home',
}: {
  draft?: {
    origin?: string;
    destination?: string;
    date?: string;
    party?: Party;
    trip?: 'oneWay' | 'roundTrip';
    returnDate?: string;
  };
  variant?: 'home' | 'bar';
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [places, setPlaces] = useState<PlaceRecord[] | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [originText, setOriginText] = useState(draft?.origin ?? '');
  const [destinationText, setDestinationText] = useState(draft?.destination ?? '');
  const [originCode, setOriginCode] = useState(draft?.origin ?? '');
  const [destinationCode, setDestinationCode] = useState(draft?.destination ?? '');
  const [departureDate, setDepartureDate] = useState(draft?.date ?? todayInBogota());
  const [trip, setTrip] = useState<'oneWay' | 'roundTrip'>(draft?.trip ?? 'oneWay');
  const [returnDate, setReturnDate] = useState(draft?.returnDate ?? draft?.date ?? todayInBogota());
  const [party, setParty] = useState<Party>(draft?.party ?? emptyParty);
  const [error, setError] = useState('');
  const minDate = todayInBogota();
  const maxDate = addCalendarDays(minDate, defaultSettings.searchWindowDays);

  useEffect(() => {
    let active = true;
    void loadPlaces(i18n.language)
      .then((next) => {
        if (!active) return;
        setCatalogFailed(false);
        setPlaces(next);
        if (draft?.origin) setOriginText(placeLabel(next, draft.origin));
        if (draft?.destination) setDestinationText(placeLabel(next, draft.destination));
      })
      .catch(() => {
        if (active) setCatalogFailed(true);
      });
    return () => {
      active = false;
    };
  }, [draft?.destination, draft?.origin, i18n.language]);

  function swapAirports() {
    setOriginText(destinationText);
    setDestinationText(originText);
    setOriginCode(destinationCode);
    setDestinationCode(originCode);
    setError('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!originCode || !destinationCode) {
      setError(t('widget.pickPlace'));
      return;
    }
    if (originCode === destinationCode) {
      setError(t('widget.samePlace'));
      return;
    }
    if (trip === 'roundTrip' && returnDate < departureDate) {
      setError(t('widget.returnBefore'));
      return;
    }
    const params = new URLSearchParams({
      origin: originCode,
      destination: destinationCode,
      date: departureDate,
      adults: String(party.adults),
      children: String(party.children),
      infants: String(party.infants),
    });
    if (trip === 'roundTrip') params.set('returnDate', returnDate);
    navigate(`/buscar?${params.toString()}`);
  }

  function changeDeparture(next: string) {
    setDepartureDate(next);
    if (returnDate < next) setReturnDate(next);
  }

  const bar = variant === 'bar';

  return (
    <form className="rounded-3xl bg-white p-4 text-ink shadow-lg sm:p-5" onSubmit={submit}>
      {bar ? (
        <div
          className="mb-3 flex flex-wrap gap-4 text-sm"
          role="radiogroup"
          aria-label={t('widget.tripType')}
        >
          <label
            className={`flex items-center gap-2 ${trip === 'roundTrip' ? 'font-semibold text-primary' : 'text-muted'}`}
          >
            <input
              type="radio"
              name="trip"
              checked={trip === 'roundTrip'}
              className="accent-primary"
              onChange={() => setTrip('roundTrip')}
            />
            {t('widget.roundTripShort')}
          </label>
          <label
            className={`flex items-center gap-2 ${trip === 'oneWay' ? 'font-semibold text-primary' : 'text-muted'}`}
          >
            <input
              type="radio"
              name="trip"
              checked={trip === 'oneWay'}
              className="accent-primary"
              onChange={() => setTrip('oneWay')}
            />
            {t('widget.oneWay')}
          </label>
          <label className="flex items-center gap-2 text-muted">
            <input type="radio" disabled name="trip" />
            {t('widget.multiShort')}
          </label>
        </div>
      ) : (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('widget.tripType')}>
          <button
            type="button"
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              trip === 'oneWay' ? 'bg-primary text-white' : 'bg-canvas text-muted'
            }`}
            onClick={() => setTrip('oneWay')}
          >
            {t('widget.oneWay')}
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              trip === 'roundTrip' ? 'bg-primary text-white' : 'bg-canvas text-muted'
            }`}
            onClick={() => setTrip('roundTrip')}
          >
            {t('widget.roundTrip')}
          </button>
          <span className="rounded-full bg-canvas px-3 py-1 text-xs font-medium text-muted">
            {t('widget.multi')}
          </span>
        </div>
      )}

      <div
        className={
          bar
            ? 'grid gap-2 lg:grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1.15fr)_9.5rem_8.5rem_12rem_auto] lg:items-end'
            : 'grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_11rem_11rem_13rem_auto] lg:items-end'
        }
      >
        <PlaceField
          compact={bar}
          label={t('widget.origin')}
          placeholder={t('widget.placeholder')}
          text={originText}
          places={places}
          catalogFailed={catalogFailed}
          onTextChange={(value) => {
            setOriginText(value);
            setOriginCode('');
            setError('');
          }}
          onSelect={(place) => {
            setOriginText(`${place.name} (${place.code})`);
            setOriginCode(place.code);
            setError('');
          }}
        />

        <button
          type="button"
          onClick={swapAirports}
          className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-line text-primary hover:border-primary lg:mb-1"
          aria-label={t('widget.swap')}
        >
          <ArrowLeftRight size={16} />
        </button>

        <PlaceField
          compact={bar}
          label={t('widget.destination')}
          placeholder={t('widget.placeholder')}
          text={destinationText}
          places={places}
          catalogFailed={catalogFailed}
          onTextChange={(value) => {
            setDestinationText(value);
            setDestinationCode('');
            setError('');
          }}
          onSelect={(place) => {
            setDestinationText(`${place.name} (${place.code})`);
            setDestinationCode(place.code);
            setError('');
          }}
        />

        <DateField
          compact={bar}
          label={t('widget.departure')}
          value={departureDate}
          min={minDate}
          max={maxDate}
          onChange={changeDeparture}
        />

        {trip === 'roundTrip' ? (
          <DateField
            compact={bar}
            label={t('widget.return')}
            value={returnDate < departureDate ? departureDate : returnDate}
            min={departureDate}
            max={maxDate}
            onChange={setReturnDate}
          />
        ) : bar ? (
          <label className="block text-left">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
              {t('widget.return')}
            </span>
            <input
              type="text"
              disabled
              value={t('widget.oneWay')}
              className="w-full rounded-2xl border border-line bg-canvas px-3 py-2 text-sm text-muted"
            />
          </label>
        ) : null}

        <PassengerField compact={bar} party={party} onChange={setParty} />

        <Button type="submit" className="h-[46px] w-full lg:w-auto">
          <Search size={16} aria-hidden="true" />
          {bar ? t('widget.searchFlights') : t('widget.search')}
        </Button>
      </div>

      {error ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function PlaceField({
  label,
  placeholder,
  text,
  places,
  catalogFailed,
  compact = false,
  onTextChange,
  onSelect,
}: {
  label: string;
  placeholder: string;
  text: string;
  places: PlaceRecord[] | null;
  catalogFailed: boolean;
  compact?: boolean;
  onTextChange: (value: string) => void;
  onSelect: (place: PlaceRecord) => void;
}) {
  const { t } = useTranslation();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const matches = places ? filterPlaces(places, text) : [];
  const queryReady = text.trim().length >= 3;
  const showList = open && queryReady;
  const activeIndex = Math.min(active, Math.max(matches.length - 1, 0));

  function choose(place: PlaceRecord) {
    onSelect(place);
    setOpen(false);
  }

  return (
    <label className="relative block text-left">
      <span
        className={`mb-1 block text-xs font-semibold text-muted ${compact ? 'uppercase tracking-wide' : ''}`}
      >
        {label}
      </span>
      <input
        value={text}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && matches[activeIndex] ? `${listId}-${activeIndex}` : undefined
        }
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className={`w-full rounded-2xl border border-line px-3 text-sm outline-none focus:border-primary ${compact ? 'py-2' : 'py-3'}`}
        onChange={(event) => {
          onTextChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (!showList) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((current) => Math.min(current + 1, matches.length - 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((current) => Math.max(current - 1, 0));
          } else if (event.key === 'Enter' && matches[activeIndex]) {
            event.preventDefault();
            choose(matches[activeIndex]);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {showList ? (
        <div
          id={listId}
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-2xl border border-line bg-white shadow-lg"
          onMouseDown={(event) => event.preventDefault()}
        >
          {catalogFailed ? (
            <p className="px-3 py-2 text-sm text-danger">{t('widget.catalogError')}</p>
          ) : places === null ? (
            <p className="px-3 py-2 text-sm text-muted">{t('widget.loadingPlaces')}</p>
          ) : matches.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted">{t('widget.noMatches')}</p>
          ) : (
            <ul role="listbox">
              {matches.map((place, index) => (
                <li key={`${place.type}-${place.code}-${place.name}`} role="presentation">
                  <button
                    id={`${listId}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${
                      index === activeIndex ? 'bg-canvas' : 'bg-white'
                    }`}
                    onClick={() => choose(place)}
                  >
                    <span>
                      {place.name} ({place.code})
                    </span>
                    <span className="text-xs text-muted">
                      {place.type === 'airport' ? t('widget.airport') : t('widget.city')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </label>
  );
}
