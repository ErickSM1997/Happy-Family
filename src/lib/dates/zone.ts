// Fusos horários: do instante para a data e a hora de um lugar, e de volta.
// Usa só Intl.DateTimeFormat#format (presente no Hermes), sem formatToParts.
import { type CivilDate, formatCivil, parseCivil } from './civil';

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Relógio do lugar no instante: "MM/DD/AAAA, HH:MM:SS" → partes. */
function wallClock(instantMs: number, timeZone: string) {
  const text = formatter(timeZone).format(new Date(instantMs));
  const [month, day, year, hour, minute, second] = (text.match(/\d+/g) ?? []).map(Number);
  return {
    year: year ?? 1970,
    month: month ?? 1,
    day: day ?? 1,
    hour: (hour ?? 0) % 24,
    minute: minute ?? 0,
    second: second ?? 0,
  };
}

export function zonedParts(instantMs: number, timeZone: string): { date: CivilDate; minutes: number } {
  const w = wallClock(instantMs, timeZone);
  return { date: formatCivil(w.year, w.month, w.day), minutes: w.hour * 60 + w.minute };
}

function offsetMs(instantMs: number, timeZone: string): number {
  const w = wallClock(instantMs, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/** "HH:MM" ou "HH:MM:SS" → minutos desde a meia-noite. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesToTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Instante de uma data e hora no relógio do lugar (sem hora = meia-noite). */
export function instantOf(date: CivilDate, time: string | null, timeZone: string): number {
  const { year, month, day } = parseCivil(date);
  const minutes = time ? timeToMinutes(time) : 0;
  const guess = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
  const first = guess - offsetMs(guess, timeZone);
  const second = guess - offsetMs(first, timeZone);
  return second;
}

export function nowParts(timeZone: string, nowMs = Date.now()): { date: CivilDate; minutes: number } {
  return zonedParts(nowMs, timeZone);
}
