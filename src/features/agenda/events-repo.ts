// Gravações da agenda no banco local (sobem para o servidor pela fila do PowerSync).
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import { addDays, type CivilDate, compareCivil, daysBetween } from '@/lib/dates/civil';
import { instantOf, minutesToTime, zonedParts } from '@/lib/dates/zone';
import type { EventRow } from '@/lib/powersync/schema';

import { type RepeatKind, shiftWeekdays } from './recurrence';

/** 'plan' só nasce de um plano de "Fazer juntos" (não aparece na escolha de tipo). */
export type EventKind = 'event' | 'birthday' | 'anniversary' | 'trip' | 'reunion' | 'plan';
export const EVENT_KINDS: readonly EventKind[] = ['event', 'birthday', 'anniversary', 'trip', 'reunion'];

export type CategoryColor = 'coral' | 'amber' | 'rose' | 'plum' | 'sky' | 'teal' | 'olive' | 'slate';
export const CATEGORY_COLORS: readonly CategoryColor[] = ['coral', 'amber', 'rose', 'plum', 'sky', 'teal', 'olive', 'slate'];

/** Lembretes (bits): na hora, 1 hora, 1 dia e 1 semana antes. */
export const REMINDER = { atTime: 1, hour: 2, day: 4, week: 8 } as const;
export type ReminderKey = keyof typeof REMINDER;
export const REMINDER_KEYS: readonly ReminderKey[] = ['atTime', 'hour', 'day', 'week'];

export type EventInput = {
  id?: string;
  title: string;
  kind: EventKind;
  allDay: boolean;
  startDate: CivilDate;
  /** "HH:MM" (ignorada no dia inteiro). */
  startTime: string;
  endDate: CivilDate;
  endTime: string;
  location: string;
  notes: string;
  categoryId: string | null;
  /** Uma pessoa do casal, ou null = dos dois. */
  ownerId: string | null;
  repeat: RepeatKind;
  repeatInterval: number;
  repeatWeekdays: number;
  repeatUntil: CivilDate | null;
  reminders: number;
};

export type EventContext = { coupleId: string; userId: string; timezone: string };

export function emptyEvent(date: CivilDate): EventInput {
  return {
    title: '',
    kind: 'event',
    allDay: false,
    startDate: date,
    startTime: '20:00',
    endDate: date,
    endTime: '21:00',
    location: '',
    notes: '',
    categoryId: null,
    ownerId: null,
    repeat: 'none',
    repeatInterval: 1,
    repeatWeekdays: 0,
    repeatUntil: null,
    reminders: REMINDER.hour,
  };
}

/** O que muda ao escolher o tipo: datas importantes repetem todo ano e lembram no dia e uma semana antes. */
export function eventDefaults(kind: EventKind): Partial<EventInput> {
  switch (kind) {
    case 'birthday':
    case 'anniversary':
      return { allDay: true, repeat: 'yearly', reminders: REMINDER.atTime | REMINDER.week };
    case 'trip':
      return { allDay: true, reminders: REMINDER.day };
    case 'reunion':
      return { reminders: REMINDER.day };
    default:
      return { reminders: REMINDER.hour };
  }
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isValidTime = (value: string) => TIME.test(value);

export type EventErrors = {
  title?: 'required' | 'tooLong';
  startTime?: 'invalid';
  endTime?: 'invalid';
  end?: 'beforeStart';
  until?: 'beforeStart';
};

export function validateEvent(input: EventInput): EventErrors {
  const errors: EventErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = 'required';
  else if (title.length > 120) errors.title = 'tooLong';
  if (!input.allDay) {
    if (!isValidTime(input.startTime)) errors.startTime = 'invalid';
    if (!isValidTime(input.endTime)) errors.endTime = 'invalid';
  }
  const dateOrder = compareCivil(input.endDate, input.startDate);
  if (dateOrder < 0) errors.end = 'beforeStart';
  else if (dateOrder === 0 && !input.allDay && !errors.startTime && !errors.endTime && input.endTime < input.startTime) {
    errors.end = 'beforeStart';
  }
  if (input.repeat !== 'none' && input.repeatUntil && compareCivil(input.repeatUntil, input.startDate) < 0) {
    errors.until = 'beforeStart';
  }
  return errors;
}

/**
 * Evento salvo → formulário, com as horas no fuso de quem está editando. Se no fuso de quem edita o
 * evento cai em outro dia, os dias da semana da repetição e a data final andam junto (terça às 22h em
 * São Paulo é quarta à 1h em Lisboa).
 */
export function eventFromRow(row: EventRow, viewerTz: string): EventInput {
  const allDay = !row.start_time;
  let startDate = row.start_date ?? '';
  let endDate = row.end_date ?? startDate;
  let startTime = '20:00';
  let endTime = '21:00';
  let repeatWeekdays = row.repeat_weekdays ?? 0;
  let repeatUntil = row.repeat_until;
  if (!allDay && row.start_date) {
    const tz = row.timezone ?? viewerTz;
    const start = zonedParts(instantOf(row.start_date, row.start_time, tz), viewerTz);
    const end = zonedParts(instantOf(endDate, row.end_time ?? row.start_time, tz), viewerTz);
    startDate = start.date;
    endDate = end.date;
    startTime = minutesToTime(start.minutes);
    endTime = minutesToTime(end.minutes);
    const shift = daysBetween(row.start_date, start.date);
    if (shift !== 0) {
      repeatWeekdays = shiftWeekdays(repeatWeekdays, shift);
      if (repeatUntil) repeatUntil = addDays(repeatUntil, shift);
    }
  }
  return {
    id: row.id,
    title: row.title ?? '',
    kind: (row.kind ?? 'event') as EventKind,
    allDay,
    startDate,
    startTime,
    endDate,
    endTime,
    location: row.location ?? '',
    notes: row.notes ?? '',
    categoryId: row.category_id,
    ownerId: row.owner_id,
    repeat: (row.repeat ?? 'none') as RepeatKind,
    repeatInterval: row.repeat_interval ?? 1,
    repeatWeekdays,
    repeatUntil,
    reminders: row.reminders ?? 0,
  };
}

const orNull = (text: string) => (text.trim() ? text.trim() : null);

/** Cria ou atualiza. Datas e horas ficam no fuso de quem salvou (o instante não muda). */
export async function saveEvent(db: AbstractPowerSyncDatabase, input: EventInput, ctx: EventContext): Promise<string> {
  const repeats = input.repeat !== 'none';
  const values = {
    title: input.title.trim(),
    kind: input.kind,
    start_date: input.startDate,
    start_time: input.allDay ? null : `${input.startTime}:00`,
    end_date: input.endDate,
    end_time: input.allDay ? null : `${input.endTime}:00`,
    timezone: ctx.timezone,
    location: orNull(input.location),
    notes: orNull(input.notes),
    category_id: input.categoryId,
    owner_id: input.ownerId,
    repeat: input.repeat,
    repeat_interval: repeats ? input.repeatInterval : 1,
    repeat_weekdays: input.repeat === 'weekly' ? input.repeatWeekdays : 0,
    repeat_until: repeats ? input.repeatUntil : null,
    reminders: input.reminders,
  };
  const columns = Object.keys(values) as (keyof typeof values)[];
  if (input.id) {
    await db.execute(`update events set ${columns.map((c) => `${c} = ?`).join(', ')} where id = ?`, [
      ...columns.map((c) => values[c]),
      input.id,
    ]);
    return input.id;
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  const all = ['id', 'couple_id', 'created_by', 'created_at', 'updated_at', ...columns];
  await db.execute(`insert into events (${all.join(', ')}) values (${all.map(() => '?').join(', ')})`, [
    id,
    ctx.coupleId,
    ctx.userId,
    now,
    now,
    ...columns.map((c) => values[c]),
  ]);
  return id;
}

export async function softDeleteEvent(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update events set deleted_at = ? where id = ?', [new Date().toISOString(), id]);
}

export async function restoreEvent(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update events set deleted_at = null where id = ?', [id]);
}

export type CategoryInput = { id?: string; name: string; color: CategoryColor };

export async function saveCategory(
  db: AbstractPowerSyncDatabase,
  input: CategoryInput,
  ctx: Pick<EventContext, 'coupleId' | 'userId'>,
): Promise<string> {
  const name = input.name.trim();
  if (input.id) {
    await db.execute('update categories set name = ?, color = ? where id = ?', [name, input.color, input.id]);
    return input.id;
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.execute(
    'insert into categories (id, couple_id, created_by, created_at, updated_at, name, color) values (?, ?, ?, ?, ?, ?, ?)',
    [id, ctx.coupleId, ctx.userId, now, now, name, input.color],
  );
  return id;
}

export async function softDeleteCategory(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update categories set deleted_at = ? where id = ?', [new Date().toISOString(), id]);
}
