import type { TaskNudgeRow, TaskRow } from '@/lib/powersync/schema';

import { groupTasks, nextDueDate, nudgeState } from './model';

function task(partial: Partial<TaskRow> & { id: string }): TaskRow {
  return {
    couple_id: 'c1',
    created_by: 'a',
    created_at: '2026-11-01T12:00:00Z',
    effort: 2,
    rotation: 'none',
    logged: 0,
    updated_at: '2026-11-01T12:00:00Z',
    deleted_at: null,
    title: partial.id,
    note: null,
    assignee_id: null,
    due_date: null,
    repeat: 'none',
    repeat_interval: 1,
    series_id: null,
    done_at: null,
    done_by: null,
    ...partial,
  };
}

const tasks = [
  task({ id: 'atrasada', due_date: '2026-11-05' }),
  task({ id: 'hoje', due_date: '2026-11-08' }),
  task({ id: 'sexta', due_date: '2026-11-13' }),
  task({ id: 'domingo', due_date: '2026-11-15' }),
  task({ id: 'depois', due_date: '2026-12-01' }),
  task({ id: 'sem-data-1', created_at: '2026-11-02T00:00:00Z' }),
  task({ id: 'sem-data-2', created_at: '2026-11-03T00:00:00Z' }),
  task({ id: 'feita-antes', due_date: '2026-11-08', done_at: '2026-11-06T10:00:00Z' }),
  task({ id: 'feita-agora', done_at: '2026-11-08T10:00:00Z' }),
  task({ id: 'excluida', due_date: '2026-11-08', deleted_at: '2026-11-07T00:00:00Z' }),
];
const ids = (list: TaskRow[]) => list.map((t) => t.id);

test('grupos com a semana começando no domingo', () => {
  // Domingo, 8 de novembro: a semana vai até sábado, 14.
  const g = groupTasks(tasks, '2026-11-08', 0);
  expect(ids(g.today)).toEqual(['atrasada', 'hoje']);
  expect(ids(g.week)).toEqual(['sexta']);
  expect(ids(g.later)).toEqual(['domingo', 'depois']);
  expect(ids(g.noDate)).toEqual(['sem-data-1', 'sem-data-2']);
  expect(ids(g.done)).toEqual(['feita-agora', 'feita-antes']);
});

test('grupos com a semana começando na segunda', () => {
  // Domingo, 8 de novembro é o último dia da semana: nada mais cabe em "Esta semana".
  const g = groupTasks(tasks, '2026-11-08', 1);
  expect(ids(g.week)).toEqual([]);
  expect(ids(g.later)).toEqual(['sexta', 'domingo', 'depois']);
});

test('próxima data da tarefa repetida', () => {
  expect(nextDueDate(task({ id: 'x', due_date: '2026-11-08', repeat: 'daily', repeat_interval: 2 }))).toBe('2026-11-10');
  expect(nextDueDate(task({ id: 'x', due_date: '2026-11-08', repeat: 'weekly', repeat_interval: 1 }))).toBe('2026-11-15');
  expect(nextDueDate(task({ id: 'x', due_date: '2026-01-31', repeat: 'monthly', repeat_interval: 1 }))).toBe('2026-02-28');
  // Com a data da primeira da série, o dia 31 volta nos meses que têm 31.
  expect(nextDueDate(task({ id: 'x', due_date: '2026-02-28', repeat: 'monthly', repeat_interval: 1 }), '2026-01-31')).toBe('2026-03-31');
  expect(nextDueDate(task({ id: 'x', due_date: null, repeat: 'none' }))).toBeNull();
});

const nudge = (minutesAgo: number, now: number): TaskNudgeRow => ({
  id: `n${minutesAgo}`,
  couple_id: 'c1',
  task_id: 't1',
  level: null,
  created_by: 'a',
  created_at: new Date(now - minutesAgo * 60_000).toISOString(),
});

test('cutucada: nível sobe até 3 e espera 1 hora entre uma e outra', () => {
  const now = Date.parse('2026-11-08T15:00:00Z');
  expect(nudgeState([], now)).toEqual({ canNudge: true, nextAtMs: null, nextLevel: 1 });
  expect(nudgeState([nudge(59, now)], now)).toEqual({ canNudge: false, nextAtMs: now + 60_000, nextLevel: 2 });
  expect(nudgeState([nudge(61, now)], now)).toEqual({ canNudge: true, nextAtMs: null, nextLevel: 2 });
  expect(nudgeState([nudge(200, now), nudge(130, now), nudge(70, now)], now)).toEqual({ canNudge: true, nextAtMs: null, nextLevel: 3 });
});
