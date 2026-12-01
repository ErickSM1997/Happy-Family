// Gravações das tarefas no banco local (sobem pela fila do PowerSync).
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import type { CivilDate } from '@/lib/dates/civil';
import type { TaskRow } from '@/lib/powersync/schema';

import type { Effort } from './effort';
import { nextDueDate } from './model';

export type TaskRepeat = 'none' | 'daily' | 'weekly' | 'monthly';
export const TASK_REPEATS: readonly TaskRepeat[] = ['none', 'daily', 'weekly', 'monthly'];

export type TaskInput = {
  id?: string;
  title: string;
  note: string;
  /** Uma pessoa do casal, ou null = os dois. */
  assigneeId: string | null;
  dueDate: CivilDate | null;
  repeat: TaskRepeat;
  repeatInterval: number;
  effort: Effort;
  /** Rodízio: só nas tarefas repetidas; a próxima vez vai para o par de quem concluiu. */
  rotation: TaskRotation;
};

export type TaskRotation = 'none' | 'alternate';

/** partnerId: o par (null no modo solo), usado pelo rodízio. */
export type TaskContext = { coupleId: string; userId: string; partnerId?: string | null };

export type TaskErrors = { title?: 'required' | 'tooLong'; dueDate?: 'requiredForRepeat' };

export function validateTask(input: TaskInput): TaskErrors {
  const errors: TaskErrors = {};
  const title = input.title.trim();
  if (!title) errors.title = 'required';
  else if (title.length > 120) errors.title = 'tooLong';
  if (input.repeat !== 'none' && !input.dueDate) errors.dueDate = 'requiredForRepeat';
  return errors;
}

export function taskFromRow(row: TaskRow): TaskInput {
  return {
    id: row.id,
    title: row.title ?? '',
    note: row.note ?? '',
    assigneeId: row.assignee_id,
    dueDate: row.due_date,
    repeat: (row.repeat ?? 'none') as TaskRepeat,
    repeatInterval: row.repeat_interval ?? 1,
    effort: (row.effort ?? 2) as Effort,
    rotation: (row.rotation ?? 'none') as TaskRotation,
  };
}

const now = () => new Date().toISOString();

export async function saveTask(db: AbstractPowerSyncDatabase, input: TaskInput, ctx: TaskContext): Promise<string> {
  const values = {
    title: input.title.trim(),
    note: input.note.trim() ? input.note.trim() : null,
    assignee_id: input.assigneeId,
    due_date: input.dueDate,
    repeat: input.dueDate ? input.repeat : 'none',
    repeat_interval: input.dueDate && input.repeat !== 'none' ? input.repeatInterval : 1,
    effort: input.effort,
    rotation: input.dueDate && input.repeat !== 'none' ? input.rotation : 'none',
  };
  const columns = Object.keys(values) as (keyof typeof values)[];
  if (input.id) {
    await db.execute(`update tasks set ${columns.map((c) => `${c} = ?`).join(', ')} where id = ?`, [
      ...columns.map((c) => values[c]),
      input.id,
    ]);
    return input.id;
  }
  const id = randomUUID();
  const stamp = now();
  const all = ['id', 'couple_id', 'created_by', 'created_at', 'updated_at', ...columns];
  await db.execute(`insert into tasks (${all.join(', ')}) values (${all.map(() => '?').join(', ')})`, [
    id,
    ctx.coupleId,
    ctx.userId,
    stamp,
    stamp,
    ...columns.map((c) => values[c]),
  ]);
  return id;
}

/**
 * Marca como feita. Se repete, cria a próxima da série na mesma transação (se os dois concluírem ao
 * mesmo tempo, o servidor fica com uma só: índice único por série e data).
 * Concluir de novo não duplica: toque duplo (a tela ainda não viu o done_at) não faz nada, e
 * reabrir e concluir reaproveita a próxima que já existe.
 */
export async function completeTask(db: AbstractPowerSyncDatabase, task: TaskRow, ctx: TaskContext): Promise<void> {
  const seriesId = task.series_id ?? task.id;
  let next: CivilDate | null = null;
  if (task.repeat && task.repeat !== 'none' && task.due_date) {
    const first = task.series_id
      ? await db.getOptional<{ due_date: string | null }>('select due_date from tasks where id = ?', [task.series_id])
      : null;
    next = nextDueDate(task, first?.due_date ?? null);
  }
  await db.writeTransaction(async (tx) => {
    const current = await tx.getOptional<{ done_at: string | null }>('select done_at from tasks where id = ?', [task.id]);
    if (!current || current.done_at) return;
    await tx.execute('update tasks set done_at = ?, done_by = ? where id = ?', [now(), ctx.userId, task.id]);
    if (!next) return;
    const existing = await tx.getOptional<{ id: string }>(
      'select id from tasks where series_id = ? and due_date = ? and deleted_at is null',
      [seriesId, next],
    );
    if (existing) return;
    const stamp = now();
    const rotates = task.rotation === 'alternate' && ctx.partnerId;
    await tx.execute(
      `insert into tasks (id, couple_id, created_by, created_at, updated_at, title, note, assignee_id, due_date, repeat, repeat_interval, series_id, effort, rotation)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        ctx.coupleId,
        ctx.userId,
        stamp,
        stamp,
        task.title,
        task.note,
        rotates ? ctx.partnerId : task.assignee_id,
        next,
        task.repeat,
        task.repeat_interval ?? 1,
        seriesId,
        task.effort ?? 2,
        task.rotation ?? 'none',
      ],
    );
  });
}

export async function reopenTask(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update tasks set done_at = null where id = ?', [id]);
}

export async function softDeleteTask(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update tasks set deleted_at = ? where id = ?', [now(), id]);
}

export async function restoreTask(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update tasks set deleted_at = null where id = ?', [id]);
}

/** Cutucada: o servidor confere o limite de 1 por hora e define o tom (nível). */
export async function nudgeTask(db: AbstractPowerSyncDatabase, task: TaskRow, ctx: TaskContext): Promise<void> {
  await db.execute('insert into task_nudges (id, couple_id, task_id, created_by, created_at) values (?, ?, ?, ?, ?)', [
    randomUUID(),
    ctx.coupleId,
    task.id,
    ctx.userId,
    now(),
  ]);
}

/** "Eu que lembrei": registra algo resolvido fora do app, já como feito por mim (conta lembrar e fazer). */
export async function logDone(db: AbstractPowerSyncDatabase, input: { title: string; effort: Effort }, ctx: TaskContext): Promise<string> {
  const id = randomUUID();
  const stamp = now();
  await db.execute(
    `insert into tasks (id, couple_id, created_by, created_at, updated_at, title, assignee_id, repeat, repeat_interval, effort, rotation, logged, done_at, done_by)
     values (?, ?, ?, ?, ?, ?, ?, 'none', 1, ?, 'none', 1, ?, ?)`,
    [id, ctx.coupleId, ctx.userId, stamp, stamp, input.title.trim(), ctx.userId, input.effort, stamp, ctx.userId],
  );
  return id;
}
