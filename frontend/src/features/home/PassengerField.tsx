import type { TFunction } from 'i18next';
import { Minus, Plus, Users } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeParty, type Party } from '@/features/home/party';

export function PassengerField({
  party,
  compact = false,
  banner = false,
  onChange,
}: {
  party: Party;
  compact?: boolean;
  banner?: boolean;
  onChange: (party: Party) => void;
}) {
  const { t } = useTranslation();
  const dialogId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const summary = partySummary(party, t);

  return (
    <div ref={rootRef} className={`relative text-left ${banner ? 'min-w-0 flex-1 lg:w-52 lg:flex-none' : ''}`}>
      {banner ? null : (
        <span
          className={`mb-1 flex items-center gap-1 text-xs font-semibold text-muted ${compact ? 'uppercase tracking-wide' : ''}`}
        >
          <Users size={12} aria-hidden="true" />
          {t('widget.passengers')}
        </span>
      )}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        className={
          banner
            ? `flex w-full items-center gap-3 rounded-2xl border bg-white px-4 py-2.5 text-left outline-none ${
                open ? 'border-primary' : 'border-line'
              }`
            : `flex w-full items-center rounded-2xl border bg-white px-3 text-left text-sm outline-none ${
                open ? 'border-primary' : 'border-line'
              } ${compact ? 'py-2' : 'py-3'}`
        }
        onClick={() => setOpen((current) => !current)}
      >
        {banner ? <Users size={18} className="shrink-0 text-muted" aria-hidden="true" /> : null}
        {banner ? (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{summary}</span>
            <span className="block truncate text-xs text-muted">{t('widget.passengersCabin')}</span>
          </span>
        ) : (
          <span className="truncate">{summary}</span>
        )}
      </button>
      {open ? (
        <div
          id={dialogId}
          role="dialog"
          aria-label={t('widget.passengers')}
          className="absolute right-0 z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-2xl border border-line bg-white p-4 shadow-lg"
        >
          <Stepper
            title={t('widget.adults')}
            hint={t('widget.adultsAge')}
            count={party.adults}
            onDecrease={() => onChange(changeParty(party, 'adults', -1))}
            onIncrease={() => onChange(changeParty(party, 'adults', 1))}
            decreaseDisabled={changeParty(party, 'adults', -1) === party}
            increaseDisabled={changeParty(party, 'adults', 1) === party}
          />
          <Stepper
            title={t('widget.children')}
            hint={t('widget.childrenAge')}
            count={party.children}
            onDecrease={() => onChange(changeParty(party, 'children', -1))}
            onIncrease={() => onChange(changeParty(party, 'children', 1))}
            decreaseDisabled={changeParty(party, 'children', -1) === party}
            increaseDisabled={changeParty(party, 'children', 1) === party}
          />
          <Stepper
            title={t('widget.infants')}
            hint={t('widget.infantsAge')}
            count={party.infants}
            onDecrease={() => onChange(changeParty(party, 'infants', -1))}
            onIncrease={() => onChange(changeParty(party, 'infants', 1))}
            decreaseDisabled={changeParty(party, 'infants', -1) === party}
            increaseDisabled={changeParty(party, 'infants', 1) === party}
          />
          <p className="mt-3 text-xs text-muted">{t('widget.partyHint')}</p>
        </div>
      ) : null}
    </div>
  );
}

function Stepper({
  title,
  hint,
  count,
  decreaseDisabled,
  increaseDisabled,
  onDecrease,
  onIncrease,
}: {
  title: string;
  hint: string;
  count: number;
  decreaseDisabled: boolean;
  increaseDisabled: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink hover:border-primary hover:text-primary disabled:border-line disabled:text-line"
          aria-label={`${t('widget.decrease')} ${title}`}
          disabled={decreaseDisabled}
          onClick={onDecrease}
        >
          <Minus size={14} />
        </button>
        <span className="w-8 text-center text-sm font-semibold" aria-live="polite">
          {count}
        </span>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink hover:border-primary hover:text-primary disabled:border-line disabled:text-line"
          aria-label={`${t('widget.increase')} ${title}`}
          disabled={increaseDisabled}
          onClick={onIncrease}
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

function partySummary(party: Party, t: TFunction): string {
  const parts = [t('widget.adultCount', { count: party.adults })];
  if (party.children > 0) parts.push(t('widget.childCount', { count: party.children }));
  if (party.infants > 0) parts.push(t('widget.infantCount', { count: party.infants }));
  return parts.join(', ');
}
