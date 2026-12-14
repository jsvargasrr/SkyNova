import type { FlightSearchResult } from '@skynova/shared';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FlightBoard } from '@/features/search/FlightBoard';
import { formatTravelDate } from '@/features/search/format';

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

const examples = ['assistant.exampleOne', 'assistant.exampleTwo', 'assistant.exampleThree'] as const;

const guides = [
  { id: 'cities', icon: MapPin },
  { id: 'dates', icon: CalendarDays },
  { id: 'party', icon: Users },
] as const;

export function AssistantPage() {
  const { t, i18n } = useTranslation();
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

  async function run(phrase: string) {
    const query = phrase.trim();
    if (busy || query.length < 3) return;
    setText(phrase);
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/v1/assistant/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: query }),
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

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(text);
  }

  function onComposerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void run(text);
    }
  }

  if (enabled === null) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-16">
        <p className="text-sm text-muted" role="status">
          {t('assistant.loading')}
        </p>
      </main>
    );
  }

  const party = search?.understood;
  const showingResults = Boolean(party && search);

  return (
    <main
      className={
        showingResults
          ? 'lg:flex lg:h-[calc(100dvh-6.75rem)] lg:flex-col lg:overflow-hidden'
          : 'flex flex-1 flex-col'
      }
    >
      <section className="bg-brand">
        <div className={`mx-auto max-w-3xl px-4 ${showingResults ? 'py-5' : 'py-8'}`}>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{t('assistant.title')}</h1>
          {showingResults ? null : <p className="mt-2 max-w-2xl text-sm text-white">{t('assistant.lead')}</p>}
          {enabled ? (
            <form className="mt-5 rounded-[1.75rem] bg-white p-3 shadow-sm sm:p-4" onSubmit={submit}>
              <label className="block">
                <span className="sr-only">{t('assistant.prompt')}</span>
                <textarea
                  required
                  minLength={3}
                  maxLength={400}
                  rows={showingResults ? 2 : 3}
                  value={text}
                  disabled={busy}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={onComposerKey}
                  placeholder={t('assistant.placeholder')}
                  className="min-h-20 w-full resize-none rounded-2xl bg-canvas px-4 py-3 text-sm text-ink outline-none focus:bg-white focus:ring-2 focus:ring-primary/30 disabled:opacity-70"
                />
              </label>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                {showingResults ? (
                  <p className="text-xs text-muted">{t('assistant.hint')}</p>
                ) : (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-muted">{t('assistant.examplesLabel')}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {examples.map((key) => (
                        <button
                          key={key}
                          type="button"
                          className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-xs text-ink hover:border-primary hover:text-primary"
                          onClick={() => void run(t(key))}
                        >
                          {t(key)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <Button type="submit" className="shrink-0" disabled={busy || text.trim().length < 3}>
                  {busy ? t('assistant.searching') : t('assistant.search')}
                </Button>
              </div>
              {notice ? (
                <p className="mt-3 rounded-2xl bg-canvas px-3 py-2 text-sm text-danger" role="alert">
                  {notice}
                </p>
              ) : null}
            </form>
          ) : (
            <div className="mt-5 rounded-[1.75rem] bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                {t('assistant.offKicker')}
              </p>
              <p className="mt-2 text-sm text-muted">{t('assistant.off')}</p>
              <Link to="/" className="mt-4 inline-block text-sm font-semibold text-primary">
                {t('comingSoon.back')}
              </Link>
            </div>
          )}
        </div>
      </section>

      {party && search ? (
        <>
          <p className="mx-auto w-full max-w-7xl shrink-0 px-4 pt-4 text-sm text-ink">
            <span className="block rounded-2xl border border-line bg-white px-4 py-3">
              {t(party.returnDate ? 'assistant.understoodRound' : 'assistant.understood', {
                origin: party.origin,
                destination: party.destination,
                date: formatTravelDate(party.date, i18n.language),
                returnDate: party.returnDate
                  ? formatTravelDate(party.returnDate, i18n.language)
                  : t('assistant.oneWay'),
              })}{' '}
              {t('assistant.party', {
                adults: party.adults,
                children: party.children,
                infants: party.infants,
                adultLabel: t(party.adults === 1 ? 'assistant.adultOne' : 'assistant.adultOther'),
                childLabel: t(party.children === 1 ? 'assistant.childOne' : 'assistant.childOther'),
                infantLabel: t(party.infants === 1 ? 'assistant.infantOne' : 'assistant.infantOther'),
              })}
            </span>
          </p>
          <FlightBoard
            key={`${party.origin}|${party.destination}|${party.date}|${party.returnDate ?? ''}|${party.adults}|${party.children}|${party.infants}`}
            result={search.result}
            returnResult={search.returnResult}
            queried={{ origin: party.origin, destination: party.destination }}
            party={{ adults: party.adults, children: party.children, infants: party.infants }}
          />
        </>
      ) : (
        <section className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
          <div className="grid gap-4 sm:grid-cols-3">
            {guides.map((guide) => {
              const Icon = guide.icon;
              return (
                <article key={guide.id} className="rounded-3xl border border-line bg-white p-5">
                  <Icon className="text-primary" size={22} aria-hidden="true" />
                  <h2 className="mt-3 text-base font-semibold">{t(`assistant.${guide.id}Title`)}</h2>
                  <p className="mt-1 text-sm text-muted">{t(`assistant.${guide.id}Body`)}</p>
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-muted">{t('assistant.inventory')}</p>
        </section>
      )}
    </main>
  );
}
