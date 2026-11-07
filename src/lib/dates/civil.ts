// Datas de calendário ("AAAA-MM-DD"), sem hora nem fuso. As contas usam UTC por baixo, então
// nunca esbarram em horário de verão.

export type CivilDate = string;

const DAY_MS = 86_400_000;
const pad = (n: number, size = 2) => String(n).padStart(size, '0');

export function parseCivil(date: CivilDate): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year: year ?? 1970, month: month ?? 1, day: day ?? 1 };
}

export function formatCivil(year: number, month: number, day: number): CivilDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Dias desde 1970-01-01. */
export function toDayNumber(date: CivilDate): number {
  const { year, month, day } = parseCivil(date);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function fromDayNumber(n: number): CivilDate {
  const d = new Date(n * DAY_MS);
  return formatCivil(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** `to - from` em dias. */
export function daysBetween(from: CivilDate, to: CivilDate): number {
  return toDayNumber(to) - toDayNumber(from);
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(date: CivilDate): number {
  return (((toDayNumber(date) + 4) % 7) + 7) % 7;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Soma meses mantendo o dia; se o mês for mais curto, cai no último dia (31/1 + 1 mês = 28/2). */
export function addMonthsClamped(date: CivilDate, months: number): CivilDate {
  const { year, month, day } = parseCivil(date);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return formatCivil(y, m, Math.min(day, daysInMonth(y, m)));
}

/** Soma anos; 29/2 cai em 28/2 nos anos comuns. */
export function addYearsClamped(date: CivilDate, years: number): CivilDate {
  return addMonthsClamped(date, years * 12);
}

export function startOfWeek(date: CivilDate, firstWeekday: number): CivilDate {
  return addDays(date, -((weekdayOf(date) - firstWeekday + 7) % 7));
}

/** Dias da grade do mês, em semanas completas (começando no primeiro dia da semana da região). */
export function monthGrid(year: number, month: number, firstWeekday: number): CivilDate[] {
  const first = formatCivil(year, month, 1);
  const last = formatCivil(year, month, daysInMonth(year, month));
  const start = startOfWeek(first, firstWeekday);
  const end = addDays(startOfWeek(last, firstWeekday), 6);
  const days: CivilDate[] = [];
  for (let n = toDayNumber(start); n <= toDayNumber(end); n++) days.push(fromDayNumber(n));
  return days;
}

export function compareCivil(a: CivilDate, b: CivilDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
