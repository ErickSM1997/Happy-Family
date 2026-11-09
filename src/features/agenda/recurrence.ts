// Repetição de eventos (e de tarefas): as mesmas regras de app.occurrence_dates no banco, testadas
// pelos mesmos casos (supabase/tests/fixtures/recurrence.json).
import {
  addDays,
  addMonthsClamped,
  type CivilDate,
  compareCivil,
  daysBetween,
  parseCivil,
  weekdayOf,
} from '@/lib/dates/civil';

export type RepeatKind = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export type RecurrenceRule = {
  repeat: RepeatKind;
  /** A cada N dias/semanas/meses/anos (1–99). */
  interval: number;
  /** Semanal: bit 0 = domingo … bit 6 = sábado; 0 = o dia da semana do início. */
  weekdays: number;
  /** Última data possível (inclusive). */
  until: CivilDate | null;
};

const MAX_OCCURRENCES = 1000;

/** Gira os dias da semana marcados (bit 0 = domingo) em `shift` dias: com +1, terça vira quarta e sábado vira domingo. */
export function shiftWeekdays(mask: number, shift: number): number {
  const s = ((shift % 7) + 7) % 7;
  if (mask === 0 || s === 0) return mask;
  return ((mask << s) | (mask >> (7 - s))) & 0x7f;
}

export function occurrenceDates(rule: RecurrenceRule, start: CivilDate, from: CivilDate, to: CivilDate): CivilDate[] {
  const last = rule.until && compareCivil(rule.until, to) < 0 ? rule.until : to;
  if (compareCivil(last, from) < 0 || compareCivil(last, start) < 0) return [];
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  const out: CivilDate[] = [];

  if (rule.repeat === 'none') {
    return compareCivil(start, from) >= 0 && compareCivil(start, last) <= 0 ? [start] : [];
  }

  if (rule.repeat === 'daily') {
    const skip = Math.max(0, Math.ceil(daysBetween(start, from) / interval));
    for (let d = addDays(start, skip * interval); compareCivil(d, last) <= 0 && out.length < MAX_OCCURRENCES; d = addDays(d, interval)) {
      out.push(d);
    }
    return out;
  }

  if (rule.repeat === 'weekly') {
    const mask = rule.weekdays > 0 ? rule.weekdays : 1 << weekdayOf(start);
    const week0 = addDays(start, -weekdayOf(start));
    const begin = compareCivil(start, from) > 0 ? start : from;
    for (let d = begin; compareCivil(d, last) <= 0 && out.length < MAX_OCCURRENCES; d = addDays(d, 1)) {
      const week = Math.floor(daysBetween(week0, d) / 7);
      if (week % interval === 0 && (mask & (1 << weekdayOf(d))) !== 0) out.push(d);
    }
    return out;
  }

  // Mensal e anual: sempre a partir do início (31/1 → 28/2 → 31/3, sem "escorregar" o dia).
  const step = rule.repeat === 'yearly' ? 12 * interval : interval;
  const s = parseCivil(start);
  const f = parseCivil(from);
  const monthsToFrom = (f.year - s.year) * 12 + (f.month - s.month);
  for (let k = Math.max(0, Math.floor(monthsToFrom / step) - 1); out.length < MAX_OCCURRENCES; k++) {
    const d = addMonthsClamped(start, k * step);
    if (compareCivil(d, last) > 0) break;
    if (compareCivil(d, from) >= 0) out.push(d);
  }
  return out;
}
