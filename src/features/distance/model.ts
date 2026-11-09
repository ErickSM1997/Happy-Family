// Modo à distância: a janela do dia em que os dois costumam estar acordados e o próximo reencontro.
import type { Occurrence } from '@/features/agenda/occurrences';
import { addDays, compareCivil } from '@/lib/dates/civil';
import { instantOf, timeToMinutes, zonedParts } from '@/lib/dates/zone';

export type Person = { timezone: string; awakeFrom: string; awakeUntil: string };
export type Window = { startMs: number; endMs: number };

/** Período acordado que começa na data local `date` (se o fim é antes do início, vai até o dia seguinte). */
function awakeWindow(person: Person, date: string): Window {
  const crosses = timeToMinutes(person.awakeUntil) <= timeToMinutes(person.awakeFrom);
  return {
    startMs: instantOf(date, person.awakeFrom, person.timezone),
    endMs: instantOf(crosses ? addDays(date, 1) : date, person.awakeUntil, person.timezone),
  };
}

/** Melhor janela de hoje (no dia de quem está vendo) em que os dois estão acordados. */
export function overlapToday(me: Person, partner: Person, nowMs: number): Window | null {
  const today = zonedParts(nowMs, me.timezone).date;
  const mine = awakeWindow(me, today);
  const partnerToday = zonedParts(mine.startMs, partner.timezone).date;
  let best: Window | null = null;
  for (const offset of [-1, 0, 1]) {
    const theirs = awakeWindow(partner, addDays(partnerToday, offset));
    const startMs = Math.max(mine.startMs, theirs.startMs);
    const endMs = Math.min(mine.endMs, theirs.endMs);
    if (endMs > startMs && (!best || endMs - startMs > best.endMs - best.startMs)) best = { startMs, endMs };
  }
  return best;
}

/** Próximo Reencontro marcado na agenda (o que ainda não começou). */
export function nextReunion(occurrences: Occurrence[], nowMs: number, viewerTz: string): Occurrence | null {
  const today = zonedParts(nowMs, viewerTz).date;
  return (
    occurrences.find((o) =>
      o.event.kind === 'reunion' && (o.startInstant !== null ? o.startInstant >= nowMs : compareCivil(o.startDate, today) >= 0),
    ) ?? null
  );
}

export function countdown(fromMs: number, toMs: number): { days: number; hours: number } {
  const hours = Math.max(0, Math.floor((toMs - fromMs) / 3_600_000));
  return { days: Math.floor(hours / 24), hours: hours % 24 };
}
