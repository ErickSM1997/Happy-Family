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

/** Uma contribuição: quem, de que tipo, quantos pontos e de onde veio (para o detalhe). */
export type BalanceEntry = {
  person: string;
  kind: keyof PersonPoints;
  points: number;
  source: { type: 'task' | 'event' | 'list'; id: string; day: CivilDate };
};

/** Cada ponto da semana, com a origem (regras no desenho da Fase 4). Só entra quem está no casal hoje. */
export function balanceEntries(input: BalanceInput): BalanceEntry[] {
  const end = addDays(input.weekStart, 6);
  const inWeek = (date: CivilDate) => date >= input.weekStart && date <= end;
  const dayOf = (iso: string) => zonedParts(Date.parse(iso), input.timeZone).date;
  const people = new Set<string>(input.people);
  const out: BalanceEntry[] = [];
  const add = (person: string | null, kind: keyof PersonPoints, points: number, source: BalanceEntry['source']) => {
    if (person && people.has(person)) out.push({ person, kind, points, source });
  };

  for (const task of input.tasks) {
    if (task.deleted_at || !task.done_at) continue;
    const day = dayOf(task.done_at);
    if (!inWeek(day)) continue;
    const source = { type: 'task' as const, id: task.id, day };
    add(task.done_by, 'doing', task.effort ?? 2, source);
    if (!task.series_id) add(task.created_by, 'remembering', 1, source);
  }

  for (const event of input.events) {
    const date = event.start_date;
    if (event.deleted_at || !date || !PLANNED_KINDS.has(event.kind ?? '') || !inWeek(date) || date > input.today) continue;
    add(event.created_by, 'remembering', 1, { type: 'event', id: event.id, day: date });
  }

  const shopping = new Map<string, { listId: string; day: CivilDate; counts: Map<string, number> }>();
  const planned = new Map<string, { person: string; listId: string; day: CivilDate }>();
  for (const item of input.items) {
    if (item.deleted_at || !item.checked_at || !item.checked_by || !item.list_id) continue;
    const day = dayOf(item.checked_at);
    if (!inWeek(day)) continue;
    const key = `${item.list_id}|${day}`;
    const group = shopping.get(key) ?? { listId: item.list_id, day, counts: new Map<string, number>() };
    group.counts.set(item.checked_by, (group.counts.get(item.checked_by) ?? 0) + 1);
    shopping.set(key, group);
    if (item.created_by && item.created_at) {
      const createdDay = dayOf(item.created_at);
      planned.set(`${item.list_id}|${item.created_by}|${createdDay}`, { person: item.created_by, listId: item.list_id, day: createdDay });
    }
  }
  for (const { listId, day, counts } of shopping.values()) {
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    if (total < SHOPPING_MIN_ITEMS) continue;
    const top = Math.max(...counts.values());
    const leaders = [...counts].filter(([, n]) => n === top).map(([person]) => person);
    for (const person of leaders) add(person, 'doing', SHOPPING_POINTS / leaders.length, { type: 'list', id: listId, day });
  }
  for (const { person, listId, day } of planned.values()) add(person, 'remembering', 1, { type: 'list', id: listId, day });

  return out;
}

/** Soma dos pontos da semana por pessoa. */
export function computeBalance(input: BalanceInput): Record<string, PersonPoints> {
  const result: Record<string, PersonPoints> = {};
  for (const p of input.people) result[p] = { doing: 0, remembering: 0 };
  for (const entry of balanceEntries(input)) {
    const slot = result[entry.person];
    if (slot) slot[entry.kind] += entry.points;
  }
  return result;
}
