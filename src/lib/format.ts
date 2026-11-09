/** "14 de março de 2021" para uma data AAAA-MM-DD (sem conversão de fuso). */
export function formatLongDate(date: string, locale: string): string {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** "14 de novembro" para um instante (ISO), no fuso do aparelho. */
export function formatDayMonth(instant: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(new Date(instant));
}

const utc = (date: string) => {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** "sexta-feira, 20 de novembro" (cabeçalho de dia na agenda). */
export function formatDayHeading(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(utc(date));
}

/** "20 de nov." */
export function formatShortDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(date));
}

/** "novembro de 2026" */
export function formatMonthYear(year: number, month: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

/** Nomes dos dias da semana começando no primeiro dia da região (0 = domingo). */
export function weekdayLabels(locale: string, firstWeekday: number, style: 'narrow' | 'short' | 'long'): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' });
  // 2026-11-01 é um domingo.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(Date.UTC(2026, 10, 1 + ((firstWeekday + i) % 7)))));
}
