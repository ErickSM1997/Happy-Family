// Regras das tarefas que o app calcula sozinho (funcionam sem internet).
import { occurrenceDates, type RepeatKind } from '@/features/agenda/recurrence';
import { addDays, addYearsClamped, type CivilDate, compareCivil, startOfWeek } from '@/lib/dates/civil';
import type { TaskNudgeRow, TaskRow } from '@/lib/powersync/schema';

export type TaskGroups = { today: TaskRow[]; week: TaskRow[]; later: TaskRow[]; noDate: TaskRow[]; done: TaskRow[] };

const byDueThenCreated = (a: TaskRow, b: TaskRow) =>
  compareCivil(a.due_date ?? '', b.due_date ?? '') || (a.created_at ?? '').localeCompare(b.created_at ?? '');

/** Hoje (com as atrasadas), Esta semana, Mais adiante, Sem data e Concluídas (mais recentes primeiro). */
export function groupTasks(tasks: TaskRow[], today: CivilDate, firstWeekday: number): TaskGroups {
  const endOfWeek = addDays(startOfWeek(today, firstWeekday), 6);
  const groups: TaskGroups = { today: [], week: [], later: [], noDate: [], done: [] };
  for (const task of tasks) {
    if (task.deleted_at) continue;
    if (task.done_at) groups.done.push(task);
    else if (!task.due_date) groups.noDate.push(task);
    else if (compareCivil(task.due_date, today) <= 0) groups.today.push(task);
    else if (compareCivil(task.due_date, endOfWeek) <= 0) groups.week.push(task);
    else groups.later.push(task);
  }
  groups.today.sort(byDueThenCreated);
  groups.week.sort(byDueThenCreated);
  groups.later.sort(byDueThenCreated);
  groups.noDate.sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  groups.done.sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
  return groups;
}

/**
 * Data da próxima vez de uma tarefa repetida. `anchor` é a data da primeira da série: com ela, uma
 * tarefa do dia 31 volta ao 31 nos meses que têm 31 (sem "escorregar" para o 28).
 */
export function nextDueDate(task: TaskRow, anchor?: CivilDate | null): CivilDate | null {
  if (!task.due_date || !task.repeat || task.repeat === 'none') return null;
  const start = anchor && compareCivil(anchor, task.due_date) <= 0 ? anchor : task.due_date;
  const rule = { repeat: task.repeat as RepeatKind, interval: task.repeat_interval ?? 1, weekdays: 0, until: null };
  const from = addDays(task.due_date, 1);
  return occurrenceDates(rule, start, from, addYearsClamped(from, 2))[0] ?? null;
}

export const NUDGE_INTERVAL_MS = 60 * 60 * 1000;

/** Pode cutucar agora? Se não, a partir de quando; e qual o tom da próxima (1, 2 ou 3). */
export function nudgeState(nudges: TaskNudgeRow[], nowMs: number): { canNudge: boolean; nextAtMs: number | null; nextLevel: 1 | 2 | 3 } {
  const nextLevel = Math.min(3, nudges.length + 1) as 1 | 2 | 3;
  const last = Math.max(...nudges.map((n) => Date.parse(n.created_at ?? '') || 0), 0);
  const nextAt = last + NUDGE_INTERVAL_MS;
  return last > 0 && nextAt > nowMs ? { canNudge: false, nextAtMs: nextAt, nextLevel } : { canNudge: true, nextAtMs: null, nextLevel };
}
