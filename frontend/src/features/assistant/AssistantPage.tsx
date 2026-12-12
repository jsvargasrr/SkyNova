import type { FlightSearchResult } from '@skynova/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FlightBoard } from '@/features/search/FlightBoard';

interface UnderstoodTrip {
  origin: string;
  destination: string;
  date: string;
  returnDate: string | null;
  adults: number;
  children: number;
  infants: number;
}

interface AssistantSearch {
  understood: UnderstoodTrip;
  result: FlightSearchResult;
  returnResult: FlightSearchResult | null;
}

export function AssistantPage() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [text, setText] = useState('');
  const [search, setSearch] = useState<AssistantSearch | null>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch('/api/v1/assistant')
      .then(async (response) => {
        if (!response.ok) throw new Error('Assistant status failed');
        return response.json() as Promise<{ enabled: boolean }>;
      })
      .then((body) => {
        if (active) setEnabled(body.enabled);
      })
      .catch(() => {
        if (active) setEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/v1/assistant/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (response.status === 503) {
        setEnabled(false);
        setSearch(null);
        return;
      }
      if (!response.ok) {
        setSearch(null);
        setNotice(t('assistant.unclear'));
        return;
      }
      setSearch((await response.json()) as AssistantSearch);
    } catch {
      setSearch(null);
      setNotice(t('assistant.error'));
    } finally {
      setBusy(false);
    }
  }

  if (enabled === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-sm text-muted">{t('assistant.loading')}</p>
      </main>
    );
  }

  if (!enabled) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          {t('assistant.offKicker')}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-primary">{t('assistant.title')}</h1>
        <p className="mt-3 text-muted">{t('assistant.off')}</p>
        <Link to="/" className="mt-6 text-sm font-semibold text-primary">
          {t('comingSoon.back')}
        </Link>
      </main>
    );
  }

  const party = search?.understood;

  return (
    <main>
      <section className="bg-brand">
        <form className="mx-auto max-w-3xl px-4 py-8" onSubmit={(event) => void submit(event)}>
          <h1 className="text-3xl font-bold text-white">{t('assistant.title')}</h1>
          <p className="mt-2 text-sm text-white">{t('assistant.lead')}</p>
          <label className="mt-5 block text-sm font-semibold text-ink">
            <span className="sr-only">{t('assistant.prompt')}</span>
            <textarea
              required
              minLength={3}
              maxLength={400}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t('assistant.placeholder')}
              className="min-h-28 w-full rounded-3xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none focus:border-primary"
            />
          </label>
          <Button type="submit" className="mt-3" disabled={busy}>
            {busy ? t('assistant.searching') : t('assistant.search')}
          </Button>
          {notice ? (
            <p className="mt-3 rounded-2xl bg-white px-3 py-2 text-sm text-danger" role="alert">
              {notice}
            </p>
          ) : null}
        </form>
      </section>
      {party && search ? (
        <>
          <p className="mx-auto max-w-6xl px-4 pt-6 text-sm text-muted">
            {t('assistant.understood', {
              origin: party.origin,
              destination: party.destination,
              date: party.date,
              returnDate: party.returnDate ?? t('assistant.oneWay'),
            })}{' '}
            {t('assistant.party', {
              adults: party.adults,
              children: party.children,
              infants: party.infants,
              adultLabel: t(party.adults === 1 ? 'assistant.adultOne' : 'assistant.adultOther'),
              childLabel: t(party.children === 1 ? 'assistant.childOne' : 'assistant.childOther'),
              infantLabel: t(party.infants === 1 ? 'assistant.infantOne' : 'assistant.infantOther'),
            })}
          </p>
          <FlightBoard
            key={`${party.origin}|${party.destination}|${party.date}|${party.returnDate ?? ''}|${party.adults}`}
            result={search.result}
            returnResult={search.returnResult}
            queried={{ origin: party.origin, destination: party.destination }}
            seatedCount={party.adults + party.children}
            party={{ adults: party.adults, children: party.children, infants: party.infants }}
          />
        </>
      ) : null}
    </main>
  );
}
