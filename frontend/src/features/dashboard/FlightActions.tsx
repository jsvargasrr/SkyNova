import { FlightStatus, type FlightMetrics } from '@skynova/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeFlightStatus } from '@/features/dashboard/dashboard-api';

export function FlightActions({
  flight,
  onChanged,
}: {
  flight: FlightMetrics;
  onChanged: (metrics: FlightMetrics) => void;
}) {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(status: 'DELAYED' | 'CANCELLED' | 'SCHEDULED') {
    setPending(true);
    setFailed(false);
    try {
      onChanged(await changeFlightStatus(flight.flightId, status));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap gap-2">
        {flight.status === FlightStatus.Scheduled ? (
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-60"
            disabled={pending}
            onClick={() => void change('DELAYED')}
          >
            {t('occupancy.delay')}
          </button>
        ) : (
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-60"
            disabled={pending}
            onClick={() => void change('SCHEDULED')}
          >
            {t('occupancy.restore')}
          </button>
        )}
        {flight.status !== FlightStatus.Cancelled ? (
          <button
            type="button"
            className="rounded-full border border-danger/30 px-3 py-1.5 text-sm font-semibold text-danger disabled:opacity-60"
            disabled={pending}
            onClick={() => void change('CANCELLED')}
          >
            {t('occupancy.cancelFlight')}
          </button>
        ) : null}
      </div>
      {failed ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {t('occupancy.statusFailed')}
        </p>
      ) : null}
    </div>
  );
}
