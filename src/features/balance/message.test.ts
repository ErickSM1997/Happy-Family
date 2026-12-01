import type { TaskRow } from '@/lib/powersync/schema';

import { balanceMessage } from './message';

const open = (id: string, r: Partial<TaskRow> = {}) =>
  ({ id, title: id, done_at: null, deleted_at: null, logged: 0, effort: 2, assignee_id: null, due_date: null, ...r }) as TaskRow;

test('pouca coisa na semana: o cartão não aparece', () => {
  expect(balanceMessage({ a: { doing: 2, remembering: 1 }, b: { doing: 1, remembering: 0 } }, 'a', 'b', []).key).toBe('hidden');
});

test('entre 40% e 60% para cada: dividiram bem', () => {
  expect(balanceMessage({ a: { doing: 4, remembering: 2 }, b: { doing: 3, remembering: 1 } }, 'a', 'b', []).key).toBe('even');
});

test('fora da faixa: diz quem segurou mais e sugere a tarefa aberta mais pesada para o outro', () => {
  const tasks = [
    open('leve', { effort: 1, assignee_id: 'a' }),
    open('pesada-depois', { effort: 3, assignee_id: null, due_date: '2026-12-05' }),
    open('pesada-antes', { effort: 3, assignee_id: 'a', due_date: '2026-12-03' }),
    open('pesada-do-b', { effort: 3, assignee_id: 'b' }),
    open('feita', { effort: 3, done_at: '2026-12-01T10:00:00Z' }),
    open('registro', { effort: 3, logged: 1 }),
    open('apagada', { effort: 3, deleted_at: '2026-12-01T10:00:00Z' }),
  ];
  const result = balanceMessage({ a: { doing: 8, remembering: 3 }, b: { doing: 2, remembering: 0 } }, 'b', 'a', tasks);
  expect(result).toMatchObject({ key: 'uneven', heavier: 'a', lighter: 'b' });
  expect(result.suggestion?.id).toBe('pesada-antes');
});

test('fora da faixa sem tarefa que sirva: sem sugestão', () => {
  const result = balanceMessage({ a: { doing: 1, remembering: 0 }, b: { doing: 6, remembering: 2 } }, 'a', 'b', []);
  expect(result).toMatchObject({ key: 'uneven', heavier: 'b', lighter: 'a' });
  expect(result.suggestion).toBeUndefined();
});
