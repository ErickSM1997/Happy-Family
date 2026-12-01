import { addDays, type CivilDate, startOfWeek } from '@/lib/dates/civil';
import { zonedParts } from '@/lib/dates/zone';
import type { EventRow, ListItemRow, TaskRow } from '@/lib/powersync/schema';

/** Pontos de uma pessoa na semana: "fazer" (o trabalho) e "lembrar" (planejar, a parte invisível). */
export type PersonPoints = { doing: number; remembering: number };

export type BalanceInput = {
  tasks: readonly TaskRow[];
  events: readonly EventRow[];
  items: readonly ListItemRow[];
  /** As duas pessoas do casal hoje. */
  people: readonly [string, string];
  weekStart: CivilDate;
  today: CivilDate;
  timeZone: string;
};

/** Tipos de evento que contam como "lembrar" (aniversário e data do casal não). */
const PLANNED_KINDS = new Set(['event', 'trip', 'reunion', 'plan']);
/** Marcar 3 ou mais itens da mesma lista no mesmo dia é "fazer a compra": 2 pontos. */
const SHOPPING_MIN_ITEMS = 3;
const SHOPPING_POINTS = 2;

export function weekRange(today: CivilDate, firstWeekday: number): { start: CivilDate; end: CivilDate } {
  const start = startOfWeek(today, firstWeekday);
  return { start, end: addDays(start, 6) };
}

/** Calcula, a partir do que já está no aparelho, os pontos de cada um na semana (regras no desenho da Fase 4). */
export function computeBalance(input: BalanceInput): Record<string, PersonPoints> {
  const end = addDays(input.weekStart, 6);
  const inWeek = (date: CivilDate) => date >= input.weekStart && date <= end;
  const dayOf = (iso: string) => zonedParts(Date.parse(iso), input.timeZone).date;
  const result: Record<string, PersonPoints> = {};
  for (const p of input.people) result[p] = { doing: 0, remembering: 0 };
  const add = (person: string | null, key: keyof PersonPoints, points: number) => {
    const slot = person ? result[person] : undefined;
    if (slot) slot[key] += points;
  };

  for (const task of input.tasks) {
    if (task.deleted_at || !task.done_at || !inWeek(dayOf(task.done_at))) continue;
    add(task.done_by, 'doing', task.effort ?? 2);
    if (!task.series_id) add(task.created_by, 'remembering', 1);
  }

  for (const event of input.events) {
    const date = event.start_date;
    if (event.deleted_at || !date || !PLANNED_KINDS.has(event.kind ?? '') || !inWeek(date) || date > input.today) continue;
    add(event.created_by, 'remembering', 1);
  }

  const shopping = new Map<string, Map<string, number>>();
  const planned = new Map<string, string>();
  for (const item of input.items) {
    if (item.deleted_at || !item.checked_at || !item.checked_by) continue;
    const day = dayOf(item.checked_at);
    if (!inWeek(day)) continue;
    const key = `${item.list_id}|${day}`;
    const counts = shopping.get(key) ?? new Map<string, number>();
    counts.set(item.checked_by, (counts.get(item.checked_by) ?? 0) + 1);
    shopping.set(key, counts);
    if (item.created_by && item.created_at) planned.set(`${item.list_id}|${item.created_by}|${dayOf(item.created_at)}`, item.created_by);
  }
  for (const counts of shopping.values()) {
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    if (total < SHOPPING_MIN_ITEMS) continue;
    const top = Math.max(...counts.values());
    const leaders = [...counts].filter(([, n]) => n === top).map(([person]) => person);
    for (const person of leaders) add(person, 'doing', SHOPPING_POINTS / leaders.length);
  }
  for (const person of planned.values()) add(person, 'remembering', 1);

  return result;
}
