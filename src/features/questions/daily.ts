// Regras da pergunta do dia que o app calcula sozinho (funciona offline): qual pergunta cai em cada
// dia, em que estado ela está para mim e a sequência de dias com as duas respostas.
import { localDateIn } from '@/features/couple/days';
import { addDays, type CivilDate, daysBetween } from '@/lib/dates/civil';
import type { DailyQuestionRow } from '@/lib/powersync/schema';

export type Slot = 1 | 2;
export type QuestionState = 'answer' | 'waiting' | 'revealed';

/** Posição (1..count) da pergunta do dia. Mesma conta de app.question_index no banco. */
export function questionForDay(firstDay: CivilDate, day: CivilDate, count: number): number {
  const n = daysBetween(firstDay, day);
  return 1 + (((n % count) + count) % count);
}

/** Hoje no fuso do casal: a pergunta troca à meia-noite desse fuso, para os dois. */
export function coupleToday(timeZone: string, now: Date = new Date()): CivilDate {
  return localDateIn(timeZone, now);
}

export function questionState(mine: { text: string | null } | null, row: DailyQuestionRow | null): QuestionState {
  if (!mine) return 'answer';
  return row?.revealed_at ? 'revealed' : 'waiting';
}

export function partnerAnswered(row: DailyQuestionRow | null, mySlot: Slot): boolean {
  if (!row) return false;
  return Boolean(mySlot === 1 ? row.answered_2_at : row.answered_1_at);
}

/** Texto do par: só existe depois de revelado. */
export function partnerAnswer(row: DailyQuestionRow | null, mySlot: Slot): string | null {
  if (!row?.revealed_at) return null;
  return (mySlot === 1 ? row.answer_2 : row.answer_1) ?? null;
}

/**
 * Sequência de dias seguidos com as duas respostas e o recorde. Se hoje ainda não foi revelado,
 * a sequência que vem até ontem continua valendo até a meia-noite.
 */
export function questionStreak(days: { day: CivilDate; revealed: boolean }[], today: CivilDate): { current: number; record: number } {
  const revealed = new Set(days.filter((d) => d.revealed).map((d) => d.day));
  let cursor = revealed.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (revealed.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let record = 0;
  let run = 0;
  let previous: CivilDate | null = null;
  for (const day of [...revealed].sort()) {
    run = previous && daysBetween(previous, day) === 1 ? run + 1 : 1;
    record = Math.max(record, run);
    previous = day;
  }
  return { current, record: Math.max(record, current) };
}

/** Texto da pergunta no idioma do app (os textos chegam como JSON por idioma), com o pt-BR de reserva. */
export function questionText(texts: string | null | undefined, language: string): string {
  if (!texts) return '';
  try {
    const parsed = JSON.parse(texts) as Record<string, string>;
    return parsed[language] ?? parsed['pt-BR'] ?? '';
  } catch {
    return '';
  }
}
