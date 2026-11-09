import { type Occurrence, occurrencesOn } from '@/features/agenda/occurrences';
import { type CivilDate, compareCivil } from '@/lib/dates/civil';
import type { TaskRow } from '@/lib/powersync/schema';

export type TodayItem = { kind: 'event'; occurrence: Occurrence } | { kind: 'task'; task: TaskRow; overdue: boolean };

/** O que há para hoje: eventos do dia (em ordem) e tarefas atrasadas ou do dia (as feitas por último). */
export function todayItems(occurrences: Occurrence[], tasks: TaskRow[], today: CivilDate): TodayItem[] {
  const events: TodayItem[] = occurrencesOn(occurrences, today).map((occurrence) => ({ kind: 'event', occurrence }));
  const live = tasks.filter((t) => !t.deleted_at && t.due_date);
  const overdue = live
    .filter((t) => !t.done_at && compareCivil(t.due_date ?? '', today) < 0)
    .sort((a, b) => compareCivil(a.due_date ?? '', b.due_date ?? ''));
  const ofToday = live
    .filter((t) => t.due_date === today)
    .sort((a, b) => Number(Boolean(a.done_at)) - Number(Boolean(b.done_at)) || (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  return [
    ...events,
    ...overdue.map((task): TodayItem => ({ kind: 'task', task, overdue: true })),
    ...ofToday.map((task): TodayItem => ({ kind: 'task', task, overdue: false })),
  ];
}
