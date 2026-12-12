import type { BookingView } from '@skynova/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { CheckoutRequestError } from '@/features/checkout/checkout-api';
import { formatClock, formatCop } from '@/features/search/format';

export function ReservationsPage() {
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice('');
    setBooking(null);
    const params = new URLSearchParams({
      code: code.trim().toUpperCase(),
      email: email.trim(),
    });
    try {
      const response = await fetch(`/api/v1/bookings/lookup?${params.toString()}`);
      if (!response.ok) throw new CheckoutRequestError(response.status);
      setBooking((await response.json()) as BookingView);
    } catch (error) {
      setNotice(
        error instanceof CheckoutRequestError && error.status === 400
          ? t('reservations.invalid')
          : t('reservations.missing'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!booking?.code) return;
    const params = new URLSearchParams({
      code: booking.code,
      email: booking.contactEmail,
    });
    const response = await fetch(`/api/v1/bookings/lookup/ticket.pdf?${params.toString()}`);
    if (!response.ok) {
      setNotice(t('reservations.missing'));
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skynova-ticket.pdf';
    link.click();
    URL.revokeObjectURL(url);
  }

  const qr = booking?.qrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(booking.qrSvg)}`
    : null;
  const flights = booking ? (booking.flights.length > 0 ? booking.flights : [booking.flight]) : [];

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-10">
      <h1 className="text-3xl font-bold text-ink">{t('reservations.title')}</h1>
      <p className="mt-2 text-sm text-muted">{t('reservations.lead')}</p>
      <form className="mt-6 space-y-3 rounded-3xl border border-line bg-white p-4" onSubmit={submit}>
        <label className="block text-sm">
          <span className="font-semibold">{t('reservations.code')}</span>
          <input
            required
            value={code}
            maxLength={6}
            autoCapitalize="characters"
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            className={fieldClass}
          />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">{t('checkout.email')}</span>
          <input
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={fieldClass}
          />
        </label>
        {notice ? (
          <p className="text-sm text-danger" role="alert">
            {notice}
          </p>
        ) : null}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? t('reservations.searching') : t('reservations.search')}
        </Button>
      </form>
      {booking ? (
        <section className="mt-6 rounded-3xl border border-line bg-white p-6">
          <p className="text-sm text-muted">{t('checkout.code')}</p>
          <p className="mt-1 text-4xl font-semibold tracking-[0.3em] text-primary">{booking.code}</p>
          {qr ? <img className="mt-4 h-40 w-40" src={qr} alt={t('checkout.qr')} /> : null}
          <div className="mt-3 space-y-1">
            {flights.map((flight) => (
              <p key={`${flight.flightNumber}-${flight.departureAt}`} className="text-sm text-muted">
                {flight.flightNumber} · {flight.origin}–{flight.destination} ·{' '}
                {formatClock(flight.departureAt, flight.timeZone, i18n.language)}
              </p>
            ))}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {booking.passengers.map((passenger) => (
              <li key={`${passenger.firstName}-${passenger.seatNumber ?? 'lap'}`}>
                {passenger.firstName} {passenger.lastName}
                {passenger.seatNumber
                  ? ` · ${t('checkout.seat', { seat: passenger.seatNumber })}`
                  : ''}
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
          <Button className="mt-4" variant="primary" onClick={() => void download()}>
            {t('checkout.download')}
          </Button>
        </section>
      ) : null}
    </main>
  );
}

const fieldClass =
  'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary';
