import { defaultSettings, type PlaceRecord } from '@skynova/shared';
import { ArrowLeftRight, MapPin, Search } from 'lucide-react';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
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

  return (
    <form
      className="rounded-[28px] bg-white px-4 py-4 text-ink shadow-[0_10px_28px_rgba(29,29,29,0.12)] sm:px-5"
      onSubmit={submit}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label={t('widget.tripType')}>
          <TripChoice
            label={t('widget.roundTripShort')}
            checked={trip === 'roundTrip'}
            onChange={() => setTrip('roundTrip')}
          />
          <TripChoice
            label={t('widget.oneWay')}
            checked={trip === 'oneWay'}
            onChange={() => setTrip('oneWay')}
          />
          <TripChoice label={t('widget.multiShort')} disabled />
        </div>
        <p className="text-sm font-medium">{t('widget.cabin')}</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 flex-col rounded-[22px] border border-line lg:flex-row lg:items-stretch">
          <PlaceField
            inset="end"
            prompt={t('widget.fromPrompt')}
            hint={t('widget.origin')}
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
          <div className="relative z-10 flex shrink-0 justify-center lg:w-0">
            <button
              type="button"
              onClick={swapAirports}
              className="-my-3 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-muted hover:border-primary hover:text-primary lg:absolute lg:top-1/2 lg:left-1/2 lg:my-0 lg:-translate-x-1/2 lg:-translate-y-1/2"
              aria-label={t('widget.swap')}
            >
              <ArrowLeftRight size={15} />
            </button>
          </div>
          <PlaceField
            inset="start"
            prompt={t('widget.toPrompt')}
            hint={t('widget.destination')}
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
          <div className="hidden w-px self-stretch bg-line lg:block" />
          <div className="flex min-w-0 flex-1 flex-col sm:flex-row lg:min-w-56 lg:flex-[1.35]">
            <DateField
              banner
              label={trip === 'roundTrip' ? t('widget.departure') : t('widget.datesPrompt')}
              value={departureDate}
              min={minDate}
              max={maxDate}
              onChange={changeDeparture}
            />
            {trip === 'roundTrip' ? (
              <DateField
                banner
                label={t('widget.return')}
                value={returnDate < departureDate ? departureDate : returnDate}
                min={departureDate}
                max={maxDate}
                onChange={setReturnDate}
              />
            ) : null}
          </div>
          <div className="hidden w-px self-stretch bg-line lg:block" />
          <PassengerField banner party={party} onChange={setParty} />
        </div>
        <button
          type="submit"
          className="bg-brand flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold text-white lg:h-16 lg:w-16 lg:flex-col lg:gap-0.5"
        >
          <Search size={18} aria-hidden="true" />
          <span className="lg:text-[11px] lg:leading-none">{t('widget.search')}</span>
        </button>
      </div>

      {error ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function TripChoice({
  label,
  checked = false,
  disabled = false,
  onChange,
}: {
  label: string;
  checked?: boolean;
  disabled?: boolean;
  onChange?: () => void;
}) {
  return (
    <label
      className={`flex items-center gap-2 ${
        disabled ? 'text-muted' : checked ? 'font-semibold text-ink' : 'text-muted'
      }`}
    >
      <input
        type="radio"
        name="trip"
        checked={checked}
        disabled={disabled}
        className="accent-primary"
        onChange={onChange}
      />
      {label}
    </label>
  );
}

function PlaceField({
  prompt,
  hint,
  text,
  places,
  catalogFailed,
  inset,
  onTextChange,
  onSelect,
}: {
  prompt: string;
  hint: string;
  inset?: 'start' | 'end';
  text: string;
  places: PlaceRecord[] | null;
  catalogFailed: boolean;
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
    <label
      className={`relative flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left ${
        inset === 'end' ? 'lg:pr-8' : inset === 'start' ? 'lg:pl-8' : 'lg:px-5'
      }`}
    >
      <MapPin size={18} className="shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <input
          value={text}
          role="combobox"
          aria-label={prompt}
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && matches[activeIndex] ? `${listId}-${activeIndex}` : undefined
          }
          placeholder={prompt}
          autoComplete="off"
          spellCheck={false}
          className="w-full bg-transparent text-sm font-semibold outline-none placeholder:font-semibold placeholder:text-ink"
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
        <span className="block truncate text-xs text-muted">{hint}</span>
      </span>
      {showList ? (
        <div
          id={listId}
          className="absolute left-3 right-3 top-full z-20 mt-1 max-h-72 overflow-auto rounded-2xl border border-line bg-white shadow-lg"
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
