// Eventos → ocorrências na agenda de quem está vendo (no fuso dessa pessoa).
import { addDays, type CivilDate, compareCivil, daysBetween } from '@/lib/dates/civil';
import { instantOf, zonedParts } from '@/lib/dates/zone';
import type { EventRow } from '@/lib/powersync/schema';

import { occurrenceDates, type RepeatKind } from './recurrence';

export type Occurrence = {
  /** Único por ocorrência: `${eventId}:${occurrenceDate}`. */
  key: string;
  eventId: string;
  /** Data de início no calendário do próprio evento (identifica a ocorrência). */
  occurrenceDate: CivilDate;
  allDay: boolean;
  /** Início e fim no calendário de quem vê (dia inteiro não muda de dia). */
  startDate: CivilDate;
  endDate: CivilDate;
  startMinutes: number | null;
  endMinutes: number | null;
  startInstant: number | null;
  endInstant: number | null;
  event: EventRow;
};

export function ruleOf(event: EventRow) {
  return {
    repeat: (event.repeat ?? 'none') as RepeatKind,
    interval: event.repeat_interval ?? 1,
    weekdays: event.repeat_weekdays ?? 0,
    until: event.repeat_until,
  };
}

function compare(a: Occurrence, b: Occurrence): number {
  return (
    compareCivil(a.startDate, b.startDate) ||
    Number(b.allDay) - Number(a.allDay) ||
    (a.startMinutes ?? 0) - (b.startMinutes ?? 0) ||
    (a.event.title ?? '').localeCompare(b.event.title ?? '')
  );
}

/** Ocorrências que tocam o intervalo [from, to] (datas de quem vê), em ordem. */
export function expandOccurrences(events: EventRow[], from: CivilDate, to: CivilDate, viewerTz: string): Occurrence[] {
  const out: Occurrence[] = [];
  for (const event of events) {
    if (event.deleted_at || !event.start_date || !event.end_date) continue;
    const span = Math.max(0, daysBetween(event.start_date, event.end_date));
    const allDay = !event.start_time;
    // Um dia de folga nas pontas: a hora de quem vê pode cair no dia anterior ou no seguinte.
    const dates = occurrenceDates(ruleOf(event), event.start_date, addDays(from, -span - 1), addDays(to, 1));
    for (const occurrenceDate of dates) {
      const endOfOccurrence = addDays(occurrenceDate, span);
      let occurrence: Occurrence;
      if (allDay) {
        occurrence = {
          key: `${event.id}:${occurrenceDate}`,
          eventId: event.id,
          occurrenceDate,
          allDay,
          startDate: occurrenceDate,
          endDate: endOfOccurrence,
          startMinutes: null,
          endMinutes: null,
          startInstant: null,
          endInstant: null,
          event,
        };
      } else {
        const tz = event.timezone ?? viewerTz;
        const startInstant = instantOf(occurrenceDate, event.start_time, tz);
        const endInstant = instantOf(endOfOccurrence, event.end_time ?? event.start_time, tz);
        const start = zonedParts(startInstant, viewerTz);
        const end = zonedParts(endInstant, viewerTz);
        occurrence = {
          key: `${event.id}:${occurrenceDate}`,
          eventId: event.id,
          occurrenceDate,
          allDay,
          startDate: start.date,
          endDate: end.date,
          startMinutes: start.minutes,
          endMinutes: end.minutes,
          startInstant,
          endInstant,
          event,
        };
      }
      if (compareCivil(occurrence.endDate, from) >= 0 && compareCivil(occurrence.startDate, to) <= 0) out.push(occurrence);
    }
  }
  return out.sort(compare);
}

/** Ocorrências que aparecem num dia (viagens de vários dias aparecem em cada um). */
export function occurrencesOn(list: Occurrence[], date: CivilDate): Occurrence[] {
  return list.filter((o) => compareCivil(o.startDate, date) <= 0 && compareCivil(o.endDate, date) >= 0);
}
