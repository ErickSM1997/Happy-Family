/** Data (AAAA-MM-DD) de agora no fuso informado: o "hoje" do casal, não o do aparelho. */
export function localDateIn(timeZone: string, now: Date = new Date()): string {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  if (typeof format.formatToParts === 'function') {
    const parts = format.formatToParts(now);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  }
  // Motores sem formatToParts: "MM/DD/AAAA" em en-US.
  const [month = '01', day = '01', year = '1970'] = format.format(now).split('/');
  return `${year}-${month}-${day}`;
}

const toUtcDay = (date: string): number => {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** Contador de dias juntos: o dia do início é o dia 1. Início no futuro conta 0. */
export function dayNumberTogether(startedOn: string, today: string): number {
  const diff = toUtcDay(today) - toUtcDay(startedOn);
  return diff < 0 ? 0 : diff + 1;
}

/** Fuso do aparelho (IANA), ex.: "America/Sao_Paulo". */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
}
