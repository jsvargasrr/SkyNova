import { defaultSettings } from '@skynova/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  DashboardRequestError,
  clearAdminToken,
  loadHoldDuration,
  saveHoldDuration,
} from '@/features/dashboard/dashboard-api';

const minMinutes = 1;
const maxMinutes = 30;

export function HoldDurationCard({ onDenied }: { onDenied: () => void }) {
  const { t } = useTranslation();
  const [minutes, setMinutes] = useState(defaultSettings.seatHoldSeconds / 60);
  const [saved, setSaved] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const denied = useRef(onDenied);
  useEffect(() => {
    denied.current = onDenied;
  });

  useEffect(() => {
    let active = true;
    loadHoldDuration()
      .then((seconds) => {
        if (!active) return;
        setMinutes(seconds / 60);
        setSaved(seconds / 60);
      })
      .catch((error: unknown) => {
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          denied.current();
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !Number.isInteger(minutes)) return;
    setBusy(true);
    setFailed(false);
    try {
      const seconds = await saveHoldDuration(minutes * 60);
      setSaved(seconds / 60);
    } catch (error) {
      if (error instanceof DashboardRequestError && error.status === 401) {
        clearAdminToken();
        denied.current();
        return;
      }
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-6 rounded-3xl border border-line bg-white p-4" onSubmit={submit}>
      <h2 className="text-lg font-semibold">{t('occupancy.holdDuration')}</h2>
      <p className="mt-1 text-sm text-muted">{t('occupancy.holdHint')}</p>
      <label className="mt-3 block text-sm">
        <span className="font-semibold">{t('occupancy.holdMinutes')}</span>
        <input
          required
          type="number"
          min={minMinutes}
          max={maxMinutes}
          step={1}
          value={minutes}
          onChange={(event) => setMinutes(Number(event.target.value))}
          className="mt-1 w-28 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
        />
      </label>
      {saved !== null ? (
        <p className="mt-2 text-sm text-muted">{t('occupancy.holdSaved', { minutes: saved })}</p>
      ) : null}
      {failed ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {t('occupancy.holdFailed')}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={busy} className="mt-3">
        {busy ? t('occupancy.holdSaving') : t('occupancy.holdSave')}
      </Button>
    </form>
  );
}
