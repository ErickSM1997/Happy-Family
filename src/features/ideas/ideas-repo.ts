import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import { addDays, type CivilDate } from '@/lib/dates/civil';
import { minutesToTime, timeToMinutes } from '@/lib/dates/zone';

import type { Place } from './catalog';

/** Um programa marcado dura 2 horas na agenda (dá para mudar no evento depois). */
const PLAN_MINUTES = 120;
/** Lembrete 1 hora antes, como os outros eventos com hora. */
const REMINDER_HOUR = 2;

const now = () => new Date().toISOString();

/** Curtir ou dispensar um cartão (e mudar de ideia depois, na mesma linha). */
export async function swipeIdea(
  db: AbstractPowerSyncDatabase,
  input: { coupleId: string; userId: string; ideaId: number; liked: boolean },
): Promise<void> {
  const existing = await db.getOptional<{ id: string }>('select id from idea_swipes where couple_id = ? and user_id = ? and idea_id = ?', [
    input.coupleId,
    input.userId,
    input.ideaId,
  ]);
  if (existing) {
    await db.execute('update idea_swipes set liked = ? where id = ?', [input.liked ? 1 : 0, existing.id]);
    return;
  }
  await db.execute('insert into idea_swipes (id, couple_id, user_id, idea_id, liked, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)', [
    randomUUID(),
    input.coupleId,
    input.userId,
    input.ideaId,
    input.liked ? 1 : 0,
    now(),
    now(),
  ]);
}

export async function createCoupleIdea(
  db: AbstractPowerSyncDatabase,
  input: { coupleId: string; title: string; note: string; place: Place },
): Promise<string> {
  const id = randomUUID();
  await db.execute('insert into couple_ideas (id, couple_id, title, note, place, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)', [
    id,
    input.coupleId,
    input.title.trim(),
    input.note.trim() || null,
    input.place,
    now(),
    now(),
  ]);
  return id;
}

export type ScheduleInput = {
  coupleId: string;
  timezone: string;
  title: string;
  date: CivilDate;
  time: string;
} & ({ planId: string } | { ideaId: number } | { coupleIdeaId: string });

/**
 * Agenda o programa: cria o evento "programa a dois" na agenda do casal e liga ao plano (criando o
 * plano quando vem direto do catálogo ou de uma ideia própria), numa transação só. Devolve o id do plano.
 */
export async function schedulePlan(db: AbstractPowerSyncDatabase, input: ScheduleInput): Promise<string> {
  const eventId = randomUUID();
  const planId = 'planId' in input ? input.planId : randomUUID();
  const start = timeToMinutes(input.time);
  const end = start + PLAN_MINUTES;
  const endDate = end >= 24 * 60 ? addDays(input.date, 1) : input.date;
  const stamp = now();
  await db.writeTransaction(async (tx) => {
    await tx.execute(
      `insert into events (id, couple_id, title, kind, start_date, start_time, end_date, end_time, timezone, owner_id, repeat,
         repeat_interval, repeat_weekdays, reminders, created_at, updated_at)
       values (?, ?, ?, 'plan', ?, ?, ?, ?, ?, null, 'none', 1, 0, ?, ?, ?)`,
      [
        eventId,
        input.coupleId,
        input.title.trim(),
        input.date,
        `${input.time}:00`,
        endDate,
        `${minutesToTime(end % (24 * 60))}:00`,
        input.timezone,
        REMINDER_HOUR,
        stamp,
        stamp,
      ],
    );
    if ('planId' in input) {
      await tx.execute('update plans set event_id = ? where id = ?', [eventId, planId]);
    } else {
      await tx.execute(
        'insert into plans (id, couple_id, idea_id, couple_idea_id, title, event_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          planId,
          input.coupleId,
          'ideaId' in input ? input.ideaId : null,
          'coupleIdeaId' in input ? input.coupleIdeaId : null,
          input.title.trim(),
          eventId,
          stamp,
          stamp,
        ],
      );
    }
  });
  return planId;
}

/** "Como foi": marca o plano como feito, com uma linha. */
export async function finishPlan(db: AbstractPowerSyncDatabase, planId: string, review: string): Promise<void> {
  await db.execute('update plans set done_at = ?, review = ? where id = ?', [now(), review.trim() || null, planId]);
}

export async function softDeletePlan(db: AbstractPowerSyncDatabase, planId: string, deleted = true): Promise<void> {
  await db.execute('update plans set deleted_at = ? where id = ?', [deleted ? now() : null, planId]);
}
