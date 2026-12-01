import type { Client } from 'pg';

import { connect, insertRow, pairedCouple, query } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Task = { id: string; done_by: string | null; effort: number; rotation: string; logged: boolean };

test('peso vale de 1 a 3', async () => {
  const { a, coupleId } = await pairedCouple(db);
  await expect(insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Faxina', effort: 4 })).rejects.toThrow('tasks_effort_check');
  const task = await insertRow<Task>(db, a, 'tasks', { couple_id: coupleId, title: 'Louça' });
  expect(task.effort).toBe(2);
  expect(task.rotation).toBe('none');
  expect(task.logged).toBe(false);
});

test('rodízio só em tarefa repetida', async () => {
  const { a, coupleId } = await pairedCouple(db);
  await expect(insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Lixo', rotation: 'alternate' })).rejects.toThrow(
    'tasks_rotation_needs_repeat',
  );
  const task = await insertRow<Task>(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Lixo',
    rotation: 'alternate',
    repeat: 'weekly',
    due_date: '2026-12-01',
  });
  expect(task.rotation).toBe('alternate');
});

test('a pessoa muda peso e rodízio, mas não desmarca o registro', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Task>(db, a, 'tasks', { couple_id: coupleId, title: 'Banheiro', repeat: 'weekly', due_date: '2026-12-01' });
  expect(await query(db, b, 'update public.tasks set effort = 3, rotation = $1 where id = $2 returning effort, rotation', ['alternate', task.id])).toEqual([
    { effort: 3, rotation: 'alternate' },
  ]);
  await expect(query(db, a, 'update public.tasks set logged = true where id = $1', [task.id])).rejects.toMatchObject({ code: '42501' });
});

test('registro já concluído grava quem fez', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const task = await insertRow<Task>(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Paguei a conta de luz',
    logged: true,
    effort: 1,
    assignee_id: a,
    done_at: new Date().toISOString(),
  });
  expect(task.done_by).toBe(a);
  expect(task.logged).toBe(true);
});

test('quem fez vem do servidor: o aparelho manda done_by, mas não dá para forjar', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Task>(db, a, 'tasks', { couple_id: coupleId, title: 'Louça' });
  // O app grava done_at e done_by juntos (conta offline); o servidor fica com quem está logado.
  expect(await query(db, a, 'update public.tasks set done_at = now(), done_by = $1 where id = $2 returning done_by', [b, task.id])).toEqual([
    { done_by: a },
  ]);
  // Mudar só o done_by depois não troca o autor.
  expect(await query(db, b, 'update public.tasks set done_by = $1 where id = $2 returning done_by', [b, task.id])).toEqual([{ done_by: a }]);
});

test('quem marcou o item vem do servidor, mesmo o aparelho mandando checked_by', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const list = await insertRow<{ id: string }>(db, a, 'lists', { couple_id: coupleId, name: 'Mercado', kind: 'grocery' });
  const item = await insertRow<{ id: string }>(db, a, 'list_items', { couple_id: coupleId, list_id: list.id, title: 'Leite' });
  expect(
    await query(db, a, 'update public.list_items set checked_at = now(), checked_by = $1 where id = $2 returning checked_by', [b, item.id]),
  ).toEqual([{ checked_by: a }]);
  expect(await query(db, b, 'update public.list_items set checked_by = $1 where id = $2 returning checked_by', [b, item.id])).toEqual([
    { checked_by: a },
  ]);
});
