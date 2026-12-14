import { PassengerType, type PassengerType as PassengerKind } from '@skynova/shared';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  addCalendarDays,
  buildMonth,
  formatFieldDate,
  monthCanShift,
  monthOf,
  shiftMonth,
  weekdayLabels,
} from '@/features/home/calendar';

export function BirthDateField({
  label,
  value,
  passengerType,
  travelDates,
  onChange,
}: {
  label: string;
  value: string;
  passengerType: PassengerKind;
  travelDates: string[];
  onChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const inputId = useId();
  const dialogId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const bounds = birthBounds(passengerType, travelDates);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  const [visible, setVisible] = useState(() => monthOf(value || bounds.openOn));
  const days = buildMonth(visible.year, visible.month);
  const weekdays = weekdayLabels(i18n.language);
  const years = yearOptions(bounds.min, bounds.max);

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

  function apply(raw: string) {
    setDraft(raw);
    if (raw === '') {
      onChange('');
      return;
    }
    const iso = parseDate(raw);
    onChange(iso && iso >= bounds.min && iso <= bounds.max ? iso : '');
  }

  function choose(iso: string) {
    onChange(iso);
    setDraft(null);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative text-sm">
      <label htmlFor={inputId} className="font-semibold">
        {label}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={inputId}
          required
          name="bday"
          autoComplete="bday"
          placeholder={t('checkout.birthPlaceholder')}
          value={text ? displayDate(text) : ''}
          aria-invalid={text !== '' && value === ''}
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
          onChange={(event) => apply(event.target.value)}
          onBlur={() => {
            setDraft((current) => {
              if (current === null) return null;
              if (value === '' && current !== '' && parseDate(current) === null) return current;
              return null;
            });
          }}
        />
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line text-primary"
          aria-label={t('checkout.openCalendar')}
          aria-expanded={open}
          aria-controls={dialogId}
          onClick={() => {
            setVisible(monthOf(value || bounds.openOn));
            setOpen((current) => !current);
          }}
        >
          <Calendar size={16} aria-hidden="true" />
        </button>
      </div>
      {open ? (
        <div
          id={dialogId}
          role="dialog"
          aria-label={label}
          className="absolute left-0 z-40 mt-2 w-[min(19rem,calc(100vw-2.5rem))] rounded-2xl border border-line bg-white p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary hover:bg-canvas disabled:text-line"
              aria-label={t('widget.prevMonth')}
              disabled={!monthCanShift(visible.year, visible.month, -1, bounds.min, bounds.max)}
              onClick={() => setVisible((current) => shiftMonth(current.year, current.month, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex min-w-0 items-center gap-1">
              <p className="truncate text-sm font-semibold capitalize">
                {monthName(visible.year, visible.month, i18n.language)}
              </p>
              <select
                aria-label={t('checkout.birthYear')}
                className="rounded-lg border border-line bg-white px-1 py-1 text-sm font-semibold"
                value={visible.year}
                onChange={(event) =>
                  setVisible((current) => ({ ...current, year: Number(event.target.value) }))
                }
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary hover:bg-canvas disabled:text-line"
              aria-label={t('widget.nextMonth')}
              disabled={!monthCanShift(visible.year, visible.month, 1, bounds.min, bounds.max)}
              onClick={() => setVisible((current) => shiftMonth(current.year, current.month, 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted">
            {weekdays.map((day) => (
              <span key={day} className="py-1">
                {day.replace('.', '')}
              </span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day) => {
              const disabled = day.iso < bounds.min || day.iso > bounds.max;
              const selected = day.iso === value;
              return (
                <button
                  key={day.iso}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={formatFieldDate(day.iso, i18n.language)}
                  className={`h-9 rounded-full text-sm ${
                    selected
                      ? 'bg-primary font-semibold text-white'
                      : disabled
                        ? 'text-line'
                        : day.inMonth
                          ? 'text-ink hover:bg-canvas'
                          : 'text-muted hover:bg-canvas'
                  }`}
                  onClick={() => choose(day.iso)}
                >
                  {Number(day.iso.slice(-2))}
                </button>
              );
            })}
          </div>
          {value ? (
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-primary"
              onClick={() => {
                onChange('');
                setDraft(null);
                setOpen(false);
              }}
            >
              {t('checkout.clearDate')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function birthBounds(type: PassengerKind, travelDates: string[]): { min: string; max: string; openOn: string } {
  const dates = travelDates.filter(isIso).sort();
  const earliest = dates[0] ?? bogotaToday();
  const latest = dates[dates.length - 1] ?? earliest;
  if (type === PassengerType.Child) {
    const min = addCalendarDays(shiftYears(latest, -12), 1);
    const max = shiftYears(earliest, -2);
    return { min, max, openOn: clamp(shiftYears(earliest, -8), min, max) };
  }
  if (type === PassengerType.Infant) {
    const min = addCalendarDays(shiftYears(latest, -2), 1);
    const max = earliest;
    return { min, max, openOn: clamp(shiftYears(earliest, -1), min, max) };
  }
  const min = shiftYears(latest, -120);
  const max = shiftYears(earliest, -12);
  return { min, max, openOn: clamp(shiftYears(earliest, -30), min, max) };
}

function yearOptions(min: string, max: string): number[] {
  const start = Number(min.slice(0, 4));
  const end = Number(max.slice(0, 4));
  return Array.from({ length: end - start + 1 }, (_, index) => end - index);
}

function monthName(year: number, month: number, locale: string): string {
  const name = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function displayDate(value: string): string {
  const iso = parseDate(value);
  if (!iso) return value;
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

function parseDate(raw: string): string | null {
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return realDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const local = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (local) return realDate(Number(local[3]), Number(local[2]), Number(local[1]));
  return null;
}

function realDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function shiftYears(iso: string, years: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(year + years, month, 0)).getUTCDate();
  return new Date(Date.UTC(year + years, month - 1, Math.min(day, last))).toISOString().slice(0, 10);
}

function clamp(iso: string, min: string, max: string): string {
  if (iso < min) return min;
  if (iso > max) return max;
  return iso;
}

function isIso(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function bogotaToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}
