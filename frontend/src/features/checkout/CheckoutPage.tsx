import {
  PassengerType,
  countries,
  type BookingView,
  type CheckoutPassenger,
  type PaymentCard,
  type PaymentConfig,
  type PassengerType as PassengerKind,
} from '@skynova/shared';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import {
  CheckoutRequestError,
  confirmBooking,
  createBooking,
  downloadTicket,
  loadBooking,
  paymentConfig,
} from '@/features/checkout/checkout-api';
import { BirthDateField } from '@/features/checkout/BirthDateField';
import { loadSeatMap } from '@/features/holds/hold-api';
import { formatClock, formatCop } from '@/features/search/format';

interface Draft {
  type: PassengerKind;
  firstName: string;
  lastName: string;
  documentType: CheckoutPassenger['documentType'];
  documentNumber: string;
  birthDate: string;
}

const documents: CheckoutPassenger['documentType'][] = ['CC', 'CE', 'PA', 'TI'];

export function CheckoutPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const holdId = params.get('holdId') ?? '';
  const flightId = params.get('flightId') ?? '';
  const returnFlightId = params.get('returnFlightId') ?? '';
  const party = readCounts(params);
  const travelDates = travelDatesFrom(params);
  const [drafts, setDrafts] = useState<Draft[]>(() => buildDrafts(party));
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('CO');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<PaymentConfig | null>(null);
  const [card, setCard] = useState<PaymentCard>({
    number: '',
    cvc: '',
    expMonth: '',
    expYear: '',
    holder: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedData, setAcceptedData] = useState(false);
  const countryOptions = useMemo(
    () => [...countries].sort((left, right) => left.name.localeCompare(right.name)),
    [],
  );

  useEffect(() => {
    if (!holdId) return;
    const stored = sessionStorage.getItem(bookingKey(holdId));
    if (!stored) return;
    let active = true;
    loadBooking(stored)
      .then((next) => {
        if (active) setBooking(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [holdId]);

  useEffect(() => {
    let active = true;
    paymentConfig()
      .then((next) => {
        if (active) setPayment(next);
      })
      .catch(() => {
        if (active)
          setPayment({ provider: 'mock', ready: true, termsUrl: null, personalDataUrl: null });
      });
    return () => {
      active = false;
    };
  }, []);

  function updateDraft(index: number, patch: Partial<Draft>) {
    setDrafts((current) =>
      current.map((draft, draftIndex) => (draftIndex === index ? { ...draft, ...patch } : draft)),
    );
  }

  if (!holdId || !flightId || !party) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-ink">
        <p className="text-sm text-danger">{t('checkout.missing')}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-primary">
          {t('checkout.back')}
        </Link>
      </main>
    );
  }

  return (
    <main
      className={`mx-auto px-4 py-8 text-ink ${
        booking && booking.status !== 'CONFIRMED' ? 'max-w-6xl' : 'max-w-3xl'
      }`}
    >
      <p className="text-sm text-muted">
        {(booking?.flights?.length ? booking.flights : booking?.flight ? [booking.flight] : [])
          .map((flight) => flight.flightNumber)
          .join(' · ')}
      </p>
      <h1 className="text-2xl font-semibold">
        {booking?.status === 'CONFIRMED' ? t('checkout.confirmed') : t('checkout.title')}
      </h1>
      {booking?.status === 'CONFIRMED' && booking.code ? (
        <Confirmed booking={booking} onDownload={() => void downloadTicket(booking.id)} />
      ) : booking ? (
        <Payment
          booking={booking}
          busy={busy}
          notice={notice}
          payment={payment}
          card={card}
          acceptedTerms={acceptedTerms}
          acceptedData={acceptedData}
          onCard={setCard}
          onAcceptedTerms={setAcceptedTerms}
          onAcceptedData={setAcceptedData}
          onPay={(outcome) => void pay(outcome)}
        />
      ) : (
        <form className="mt-6 space-y-6" autoComplete="on" onSubmit={(event) => void submit(event)}>
          <section className="rounded-3xl border border-line bg-white p-4">
            <h2 className="font-semibold">{t('checkout.contact')}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label={t('checkout.email')}>
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={fieldClass}
                />
              </Field>
              <Field label={t('checkout.country')}>
                <select
                  name="country"
                  autoComplete="country"
                  value={countryCode}
                  onChange={(event) => setCountryCode(event.target.value)}
                  className={fieldClass}
                >
                  {countryOptions.map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.name} +{country.phone}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('checkout.phone')}>
                <input
                  required
                  type="tel"
                  name="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className={fieldClass}
                />
              </Field>
            </div>
          </section>
          {drafts.map((draft, index) => (
            <PassengerFields
              key={`${draft.type}-${index}`}
              draft={draft}
              travelDates={travelDates}
              onChange={(patch) => updateDraft(index, patch)}
            />
          ))}
          {notice ? (
            <p className="text-sm text-danger" role="alert">
              {notice}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? t('checkout.submitting') : t('checkout.quote')}
          </Button>
        </form>
      )}
    </main>
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      if (drafts.some((draft) => !/^\d{4}-\d{2}-\d{2}$/.test(draft.birthDate))) {
        setNotice(t('checkout.birthInvalid'));
        return;
      }
      const map = await loadSeatMap(flightId);
      const seats = heldSeats(map);
      const returnSeats = returnFlightId ? heldSeats(await loadSeatMap(returnFlightId)) : [];
      const seated = drafts.filter((draft) => draft.type !== PassengerType.Infant);
      if (
        seats.length !== seated.length ||
        (returnFlightId && returnSeats.length !== seated.length)
      ) {
        setNotice(t('checkout.invalid'));
        return;
      }
      let seatIndex = 0;
      const passengers: CheckoutPassenger[] = drafts.map((draft) => {
        const infant = draft.type === PassengerType.Infant;
        const seatNumber = infant ? null : (seats[seatIndex] ?? null);
        const returnSeatNumber =
          infant || !returnFlightId ? null : (returnSeats[seatIndex] ?? null);
        if (!infant) seatIndex += 1;
        return {
          type: draft.type,
          firstName: draft.firstName,
          lastName: draft.lastName,
          documentType: draft.documentType,
          documentNumber: draft.documentNumber,
          birthDate: draft.birthDate,
          seatNumber,
          returnSeatNumber,
        };
      });
      const next = await createBooking({
        holdId,
        contactEmail: email,
        countryCode,
        contactPhone: phone,
        passengers,
      });
      sessionStorage.setItem(bookingKey(holdId), next.id);
      setBooking(next);
    } catch (error) {
      setNotice(messageFor(error instanceof CheckoutRequestError ? error.status : 0, t));
    } finally {
      setBusy(false);
    }
  }

  async function pay(outcome: 'APPROVED' | 'DECLINED') {
    if (!booking || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const next = await confirmBooking(booking.id, crypto.randomUUID(), {
        outcome: payment?.provider === 'wompi' ? undefined : outcome,
        acceptedTerms: payment?.provider === 'wompi' ? acceptedTerms && acceptedData : undefined,
        card:
          payment?.provider === 'wompi'
            ? { ...card, number: card.number.replace(/\s/g, '') }
            : undefined,
      });
      setBooking(next);
      if (next.paymentStatus === 'DECLINED' || next.paymentStatus === 'FAILED') {
        setNotice(t('checkout.declined'));
      }
    } catch (error) {
      setNotice(messageFor(error instanceof CheckoutRequestError ? error.status : 0, t));
    } finally {
      setBusy(false);
    }
  }
}

function Payment({
  booking,
  busy,
  notice,
  payment,
  card,
  acceptedTerms,
  acceptedData,
  onCard,
  onAcceptedTerms,
  onAcceptedData,
  onPay,
}: {
  booking: BookingView;
  busy: boolean;
  notice: string;
  payment: PaymentConfig | null;
  card: PaymentCard;
  acceptedTerms: boolean;
  acceptedData: boolean;
  onCard: (card: PaymentCard) => void;
  onAcceptedTerms: (value: boolean) => void;
  onAcceptedData: (value: boolean) => void;
  onPay: (outcome: 'APPROVED' | 'DECLINED') => void;
}) {
  const { t, i18n } = useTranslation();
  const wompi = payment?.provider === 'wompi';
  const [now, setNow] = useState(() => Date.now());
  const flights = booking.flights?.length ? booking.flights : [booking.flight];
  const remainingMs = new Date(booking.expiresAt).getTime() - now;
  const expired = remainingMs <= 0;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-2xl bg-ink px-5 py-4 text-white">
        <p className="font-semibold">{t('checkout.secureTitle')}</p>
        <p className="mt-1 text-sm text-white/80">
          {expired
            ? t('checkout.secureExpired')
            : t('checkout.secureLead', { time: formatRemaining(remainingMs) })}
        </p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="text-lg font-semibold">{t('checkout.payMethod')}</h2>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-primary px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-primary" aria-hidden="true" />
            <span className="font-semibold">{t('checkout.cardMethod')}</span>
          </div>
          <p className="mt-3 text-sm text-muted">{t('checkout.simulated')}</p>
          {wompi ? (
            <CardFields
              card={card}
              acceptedTerms={acceptedTerms}
              acceptedData={acceptedData}
              termsUrl={payment?.termsUrl ?? null}
              personalDataUrl={payment?.personalDataUrl ?? null}
              ready={Boolean(payment?.ready)}
              onCard={onCard}
              onAcceptedTerms={onAcceptedTerms}
              onAcceptedData={onAcceptedData}
            />
          ) : null}
          <p className="mt-6 text-sm text-muted">{t('checkout.finalPrice')}</p>
          <p className="text-3xl font-bold">{formatCop(booking.totalCop, i18n.language)}</p>
          {notice ? (
            <p className="mt-3 text-sm text-danger" role="alert">
              {notice}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={
                busy || expired || (wompi && (!payment?.ready || !acceptedTerms || !acceptedData))
              }
              onClick={() => onPay('APPROVED')}
            >
              {busy
                ? t('checkout.paying')
                : t('checkout.payAmount', { amount: formatCop(booking.totalCop, i18n.language) })}
            </Button>
            {wompi ? null : (
              <Button variant="ghost" disabled={busy || expired} onClick={() => onPay('DECLINED')}>
                {t('checkout.decline')}
              </Button>
            )}
          </div>
        </section>
        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-lg font-semibold">{t('checkout.itinerary')}</h2>
            <p className="mt-1 text-sm text-muted">
              {t('checkout.passengers', { count: booking.passengers.length })}
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {booking.passengers.map((passenger) => (
                <li
                  key={`${passenger.firstName}-${passenger.lastName}-${passenger.seatNumber ?? 'lap'}`}
                  className="flex items-start justify-between gap-3"
                >
                  <span>
                    {passenger.firstName} {passenger.lastName}
                    {passenger.seatNumber ? ` · ${passenger.seatNumber}` : ''}
                    {passenger.returnSeatNumber ? ` · ${passenger.returnSeatNumber}` : ''}
                  </span>
                  <span className="shrink-0 font-semibold">
                    {formatCop(passenger.appliedFareCop, i18n.language)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
              <span className="font-semibold">{t('checkout.total')}</span>
              <span className="text-lg font-bold">{formatCop(booking.totalCop, i18n.language)}</span>
            </div>
          </section>
          {flights.map((flight) => (
            <article
              key={`${flight.flightNumber}-${flight.departureAt}`}
              className="rounded-2xl border border-line bg-white p-4"
            >
              <p className="text-sm font-semibold">
                {t('checkout.flightRoute', { origin: flight.origin, destination: flight.destination })}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted">{t('checkout.departure')}</p>
                  <p className="text-2xl font-bold">{flight.origin}</p>
                  <p className="mt-1 text-sm">{formatTravelDay(flight.departureAt, flight.timeZone, i18n.language)}</p>
                  <p className="text-sm font-semibold">
                    {formatClock(flight.departureAt, flight.timeZone, i18n.language)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">{t('checkout.destination')}</p>
                  <p className="text-2xl font-bold">{flight.destination}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted">
                {t('checkout.flightLabel')} {flight.flightNumber}
              </p>
            </article>
          ))}
        </aside>
      </div>
    </div>
  );
}

function CardFields({
  card,
  acceptedTerms,
  acceptedData,
  termsUrl,
  personalDataUrl,
  ready,
  onCard,
  onAcceptedTerms,
  onAcceptedData,
}: {
  card: PaymentCard;
  acceptedTerms: boolean;
  acceptedData: boolean;
  termsUrl: string | null;
  personalDataUrl: string | null;
  ready: boolean;
  onCard: (card: PaymentCard) => void;
  onAcceptedTerms: (value: boolean) => void;
  onAcceptedData: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <p className="text-sm text-muted sm:col-span-2">
        {ready ? t('checkout.sandboxHint') : t('checkout.providerOff')}
      </p>
      <Field label={t('checkout.cardNumber')}>
        <input
          required
          inputMode="numeric"
          autoComplete="cc-number"
          value={card.number}
          onChange={(event) => onCard({ ...card, number: event.target.value })}
          className={fieldClass}
        />
      </Field>
      <Field label={t('checkout.cardHolder')}>
        <input
          required
          autoComplete="cc-name"
          value={card.holder}
          onChange={(event) => onCard({ ...card, holder: event.target.value })}
          className={fieldClass}
        />
      </Field>
      <Field label={t('checkout.cardExpiry')}>
        <span className="grid grid-cols-2 gap-2">
          <input
            required
            inputMode="numeric"
            placeholder="MM"
            autoComplete="cc-exp-month"
            value={card.expMonth}
            onChange={(event) => onCard({ ...card, expMonth: event.target.value })}
            className={fieldClass}
          />
          <input
            required
            inputMode="numeric"
            placeholder="AA"
            autoComplete="cc-exp-year"
            value={card.expYear}
            onChange={(event) => onCard({ ...card, expYear: event.target.value })}
            className={fieldClass}
          />
        </span>
      </Field>
      <Field label={t('checkout.cardCvc')}>
        <input
          required
          inputMode="numeric"
          autoComplete="cc-csc"
          value={card.cvc}
          onChange={(event) => onCard({ ...card, cvc: event.target.value })}
          className={fieldClass}
        />
      </Field>
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(event) => onAcceptedTerms(event.target.checked)}
        />
        <span>
          {t('checkout.acceptTerms')}
          {termsUrl ? (
            <>
              {' '}
              <a
                className="font-semibold text-primary"
                href={termsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Wompi
              </a>
            </>
          ) : null}
        </span>
      </label>
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={acceptedData}
          onChange={(event) => onAcceptedData(event.target.checked)}
        />
        <span>
          {t('checkout.acceptData')}
          {personalDataUrl ? (
            <>
              {' '}
              <a
                className="font-semibold text-primary"
                href={personalDataUrl}
                target="_blank"
                rel="noreferrer"
              >
                Wompi
              </a>
            </>
          ) : null}
        </span>
      </label>
    </div>
  );
}

function Confirmed({ booking, onDownload }: { booking: BookingView; onDownload: () => void }) {
  const { t, i18n } = useTranslation();
  const qr = booking.qrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(booking.qrSvg)}`
    : null;
  return (
    <section className="mt-6 rounded-3xl border border-line bg-white p-6">
      <p className="text-sm text-muted">{t('checkout.code')}</p>
      <p className="mt-1 text-4xl font-semibold tracking-[0.3em] text-primary">{booking.code}</p>
      {qr ? <img className="mt-4 h-40 w-40" src={qr} alt={t('checkout.qr')} /> : null}
      <FlightLine booking={booking} />
      <ul className="mt-4 space-y-2 text-sm">
        {booking.passengers.map((passenger) => (
          <li key={`${passenger.firstName}-${passenger.seatNumber ?? 'lap'}`}>
            {passenger.firstName} {passenger.lastName}
            {passenger.seatNumber ? ` · ${t('checkout.seat', { seat: passenger.seatNumber })}` : ''}
            {passenger.returnSeatNumber
              ? ` · ${t('checkout.returnSeat', { seat: passenger.returnSeatNumber })}`
              : ''}
          </li>
        ))}
      </ul>
      <p className="mt-4 font-semibold">{formatCop(booking.totalCop, i18n.language)}</p>
      <ul className="mt-2 space-y-1 text-sm text-muted">
        {booking.tickets.map((ticket) => (
          <li key={ticket.ticketNumber}>
            {ticket.passengerName} · {ticket.ticketNumber}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted">{booking.contactEmail}</p>
      <Button className="mt-4" variant="primary" onClick={onDownload}>
        {t('checkout.download')}
      </Button>
    </section>
  );
}

function FlightLine({ booking }: { booking: BookingView }) {
  const { i18n } = useTranslation();
  const flights = booking.flights?.length ? booking.flights : [booking.flight];
  return (
    <div className="mt-3 space-y-1">
      {flights.map((flight) => (
        <p key={`${flight.flightNumber}-${flight.departureAt}`} className="text-sm text-muted">
          {flight.flightNumber} · {flight.origin}–{flight.destination} ·{' '}
          {formatClock(flight.departureAt, flight.timeZone, i18n.language)}
        </p>
      ))}
    </div>
  );
}

function heldSeats(map: { seats: Array<{ heldByYou: boolean; seatNumber: string }> }): string[] {
  return map.seats
    .filter((seat) => seat.heldByYou)
    .map((seat) => seat.seatNumber)
    .sort();
}

function PassengerFields({
  draft,
  travelDates,
  onChange,
}: {
  draft: Draft;
  travelDates: string[];
  onChange: (patch: Partial<Draft>) => void;
}) {
  const { t } = useTranslation();
  const label =
    draft.type === PassengerType.Adult
      ? t('checkout.adult')
      : draft.type === PassengerType.Child
        ? t('checkout.child')
        : t('checkout.infant');
  return (
    <section className="rounded-3xl border border-line bg-white p-4">
      <h2 className="font-semibold">{label}</h2>
      {draft.type === PassengerType.Infant ? (
        <p className="mt-1 text-sm text-muted">{t('checkout.infantSeat')}</p>
      ) : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={t('checkout.firstName')}>
          <input
            required
            name="given-name"
            autoComplete="given-name"
            value={draft.firstName}
            onChange={(event) => onChange({ firstName: event.target.value })}
            className={fieldClass}
          />
        </Field>
        <Field label={t('checkout.lastName')}>
          <input
            required
            name="family-name"
            autoComplete="family-name"
            value={draft.lastName}
            onChange={(event) => onChange({ lastName: event.target.value })}
            className={fieldClass}
          />
        </Field>
        <Field label={t('checkout.documentType')}>
          <select
            name="passenger-document-type"
            autoComplete="off"
            value={draft.documentType}
            onChange={(event) =>
              onChange({ documentType: event.target.value as Draft['documentType'] })
            }
            className={fieldClass}
          >
            {documents.map((document) => (
              <option key={document} value={document}>
                {t(`checkout.doc.${document}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('checkout.documentNumber')}>
          <input
            required
            name="passenger-document"
            autoComplete="off"
            minLength={4}
            value={draft.documentNumber}
            onChange={(event) => onChange({ documentNumber: event.target.value })}
            className={fieldClass}
          />
        </Field>
        <BirthDateField
          label={t('checkout.birthDate')}
          value={draft.birthDate}
          passengerType={draft.type}
          travelDates={travelDates}
          onChange={(birthDate) => onChange({ birthDate })}
        />
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

const fieldClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary';

function buildDrafts(party: { adults: number; children: number; infants: number } | null): Draft[] {
  if (!party) return [];
  const types = [
    ...Array.from({ length: party.adults }, () => PassengerType.Adult),
    ...Array.from({ length: party.children }, () => PassengerType.Child),
    ...Array.from({ length: party.infants }, () => PassengerType.Infant),
  ];
  return types.map((type) => ({
    type,
    firstName: '',
    lastName: '',
    documentType: 'CC',
    documentNumber: '',
    birthDate: '',
  }));
}

function travelDatesFrom(params: URLSearchParams): string[] {
  const dates = [params.get('date') ?? '', params.get('returnDate') ?? ''].filter((value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value),
  );
  if (dates.length > 0) return dates;
  return [new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())];
}

function formatTravelDay(iso: string, timeZone: string, language: string): string {
  const locale = language === 'en' ? 'en-US' : language === 'pt' ? 'pt-BR' : 'es-CO';
  const label = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function readCounts(
  params: URLSearchParams,
): { adults: number; children: number; infants: number } | null {
  const adults = Number(params.get('adults'));
  const children = Number(params.get('children') ?? 0);
  const infants = Number(params.get('infants') ?? 0);
  if (!Number.isInteger(adults) || adults < 1) return null;
  if (!Number.isInteger(children) || children < 0) return null;
  if (!Number.isInteger(infants) || infants < 0) return null;
  return { adults, children, infants };
}

function bookingKey(holdId: string): string {
  return `skynova.booking.${holdId}`;
}

function messageFor(
  status: number,
  t: (key: 'checkout.expired' | 'checkout.invalid') => string,
): string {
  if (status === 409) return t('checkout.expired');
  return t('checkout.invalid');
}
