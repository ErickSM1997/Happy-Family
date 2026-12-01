import { expandOccurrences } from '@/features/agenda/occurrences';
import { ev } from '@/features/agenda/test-utils';
import type { TaskRow } from '@/lib/powersync/schema';

import { todayItems } from './today';

const task = (id: string, due: string | null, done = false): TaskRow => ({
  id,
  couple_id: 'c1',
  created_by: 'a',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: null,
  effort: 2,
  rotation: 'none',
  logged: 0,
  deleted_at: null,
  title: id,
  note: null,
  assignee_id: null,
  due_date: due,
  repeat: 'none',
  repeat_interval: 1,
  series_id: null,
  done_at: done ? '2026-11-08T10:00:00Z' : null,
  done_by: done ? 'b' : null,
});

test('hoje: eventos em ordem de hora, depois tarefas atrasadas e do dia (feitas por último)', () => {
  const occurrences = expandOccurrences(
    [
      ev({ id: 'jantar', start_date: '2026-11-08', end_date: '2026-11-08', start_time: '20:00:00', end_time: '22:00:00' }),
      ev({ id: 'feira', start_date: '2026-11-08', end_date: '2026-11-08' }),
      ev({ id: 'amanha', start_date: '2026-11-09', end_date: '2026-11-09' }),
    ],
    '2026-11-08',
    '2026-11-08',
    'America/Sao_Paulo',
  );
  const tasks = [task('feita', '2026-11-08', true), task('luz', '2026-11-08'), task('atrasada', '2026-11-05'), task('depois', '2026-11-10'), task('sem-data', null)];
  const items = todayItems(occurrences, tasks, '2026-11-08');
  expect(items.map((i) => (i.kind === 'event' ? `e:${i.occurrence.eventId}` : `t:${i.task.id}${i.overdue ? '!' : ''}`))).toEqual([
    'e:feira',
    'e:jantar',
    't:atrasada!',
    't:luz',
    't:feita',
  ]);
});
