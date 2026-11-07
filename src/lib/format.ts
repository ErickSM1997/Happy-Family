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
