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
