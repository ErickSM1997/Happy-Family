import type { EventRow, ListItemRow, TaskRow } from '@/lib/powersync/schema';

import { computeBalance, weekRange } from './balance';
import fixture from './fixtures/balance.json';

type Partial<T> = { [K in keyof T]?: T[K] };
const task = (r: Partial<TaskRow>) => ({ deleted_at: null, series_id: null, logged: 0, effort: 2, ...r }) as TaskRow;
const event = (r: Partial<EventRow>) => ({ deleted_at: null, ...r }) as EventRow;
const item = (r: Partial<ListItemRow>) => ({ deleted_at: null, ...r }) as ListItemRow;

describe.each(fixture.cases)('$name', (c) => {
  test('pontos de cada um', () => {
    const result = computeBalance({
      tasks: ((c as { tasks?: Partial<TaskRow>[] }).tasks ?? []).map(task),
      events: ((c as { events?: Partial<EventRow>[] }).events ?? []).map(event),
      items: ((c as { items?: Partial<ListItemRow>[] }).items ?? []).map(item),
      people: ['a', 'b'],
      weekStart: c.weekStart,
      today: c.today,
      timeZone: 'America/Sao_Paulo',
    });
    expect(result).toEqual(c.expected);
  });
});

test('a semana segue o primeiro dia da região', () => {
  expect(weekRange('2026-12-03', 1)).toEqual({ start: '2026-11-30', end: '2026-12-06' });
  expect(weekRange('2026-12-03', 0)).toEqual({ start: '2026-11-29', end: '2026-12-05' });
});
