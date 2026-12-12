function localeTag(language: string): string {
  if (language === 'en') return 'en-US';
  if (language === 'pt') return 'pt-BR';
  return 'es-CO';
}

export function formatCop(amount: number, language: string): string {
  return new Intl.NumberFormat(localeTag(language), {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatClock(iso: string, timeZone: string, language: string): string {
  return new Intl.DateTimeFormat(localeTag(language), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(iso));
}

export function formatTravelDate(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(localeTag(language), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date(`${isoDate}T12:00:00Z`));
}
