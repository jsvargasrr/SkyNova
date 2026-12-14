import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  addCalendarDays,
  buildMonth,
  formatBannerDate,
  formatFieldDate,
  monthCanShift,
  monthOf,
  monthTitle,
  shiftMonth,
  weekdayLabels,
} from '@/features/home/calendar';

export function DateField({
  label,
  value,
  min,
  max,
  compact = false,
  banner = false,
  onChange,
}: {
  label: string;
  value: string;
  min: string;
  max: string;
  compact?: boolean;
  banner?: boolean;
  onChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const dialogId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(() => monthOf(value));
  const [focusIso, setFocusIso] = useState(value);
  const days = buildMonth(visible.year, visible.month);
  const weekdays = weekdayLabels(i18n.language);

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

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focusIso}"]`)?.focus();
  }, [focusIso, open, visible.month, visible.year]);

  function reveal(iso: string) {
    const month = monthOf(iso);
    setFocusIso(iso);
    setVisible(month);
  }

  function nudge(daysToAdd: number) {
    const next = addCalendarDays(focusIso, daysToAdd);
    if (next < min || next > max) return;
    reveal(next);
  }

  return (
    <div ref={rootRef} className={`relative text-left ${banner ? 'min-w-32 flex-1 lg:w-auto lg:flex-none' : ''}`}>
      {banner ? null : (
        <span
          className={`mb-1 block text-xs font-semibold text-muted ${compact ? 'uppercase tracking-wide' : ''}`}
        >
          {label}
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
            : `flex w-full items-center justify-between gap-2 rounded-2xl border bg-white px-3 text-left text-sm outline-none ${
                open ? 'border-primary' : 'border-line'
              } ${compact ? 'py-2' : 'py-3'}`
        }
        onClick={() => {
          reveal(value);
          setOpen((current) => !current);
        }}
      >
        {banner ? <Calendar size={18} className="shrink-0 text-muted" aria-hidden="true" /> : null}
        {banner ? (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{label}</span>
            <span className="block truncate text-xs text-muted">
              {formatBannerDate(value, i18n.language)}
            </span>
          </span>
        ) : (
          <span>{formatFieldDate(value, i18n.language)}</span>
        )}
        {banner ? null : (
          <Calendar size={16} className="shrink-0 text-primary" aria-hidden="true" />
        )}
      </button>
      {open ? (
        <div
          id={dialogId}
          role="dialog"
          aria-label={label}
          className="absolute left-0 z-30 mt-2 w-[min(19rem,calc(100vw-2.5rem))] rounded-2xl border border-line bg-white p-3 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              nudge(1);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              nudge(-1);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              nudge(7);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              nudge(-7);
            }
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary hover:bg-canvas disabled:text-line"
              aria-label={t('widget.prevMonth')}
              disabled={!monthCanShift(visible.year, visible.month, -1, min, max)}
              onClick={() => setVisible((current) => shiftMonth(current.year, current.month, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <p className="text-sm font-semibold">
              {monthTitle(visible.year, visible.month, i18n.language)}
            </p>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary hover:bg-canvas disabled:text-line"
              aria-label={t('widget.nextMonth')}
              disabled={!monthCanShift(visible.year, visible.month, 1, min, max)}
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
              const disabled = day.iso < min || day.iso > max;
              const selected = day.iso === value;
              return (
                <button
                  key={day.iso}
                  type="button"
                  data-iso={day.iso}
                  disabled={disabled}
                  aria-pressed={selected}
                  aria-label={formatFieldDate(day.iso, i18n.language)}
                  className={`h-9 rounded-full text-sm ${
                    selected
                      ? 'bg-primary font-semibold text-white'
                      : disabled
                        ? 'text-line'
                        : day.iso === min
                          ? 'font-semibold text-primary hover:bg-canvas'
                          : day.inMonth
                            ? 'text-ink hover:bg-canvas'
                            : 'text-muted hover:bg-canvas'
                  }`}
                  onClick={() => {
                    onChange(day.iso);
                    setOpen(false);
                  }}
                >
                  {Number(day.iso.slice(-2))}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
