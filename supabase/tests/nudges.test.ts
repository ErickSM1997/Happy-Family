import type { Client } from 'pg';

import { admin, connect, insertRow, outsider, pairedCouple, newUser, soloSpace } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Row = { id: string; level?: number };

async function setup() {
  const { a, b, coupleId } = await pairedCouple(db);
  const forBruno = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Pagar a luz', assignee_id: b });
  return { a, b, coupleId, forBruno };
}

const nudge = (userId: string, coupleId: string, taskId: string, extra: Record<string, unknown> = {}) =>
  insertRow<Row>(db, userId, 'task_nudges', { couple_id: coupleId, task_id: taskId, ...extra });

/** Faz as cutucadas anteriores parecerem antigas (o limite é de 1 por hora). */
const age = (taskId: string) => admin(db, "update public.task_nudges set created_at = created_at - interval '2 hours' where task_id = $1", [taskId]);

test('níveis 1 → 2 → 3 e fica no 3', async () => {
  const { a, coupleId, forBruno } = await setup();
  const levels: number[] = [];
  for (let i = 0; i < 4; i++) {
    levels.push((await nudge(a, coupleId, forBruno.id, { level: 3 })).level ?? 0);
    await age(forBruno.id);
  }
  expect(levels).toEqual([1, 2, 3, 3]);
});

test('segunda cutucada em menos de 1 hora é recusada, mesmo com data antiga vinda do aparelho', async () => {
  const { a, b, coupleId, forBruno } = await setup();
  const both = await insertRow<Row>(db, b, 'tasks', { couple_id: coupleId, title: 'Lavar a louça' });
  await nudge(a, coupleId, forBruno.id);
  await expect(nudge(a, coupleId, forBruno.id, { created_at: '2020-01-01T00:00:00Z' })).rejects.toThrow(/nudge_too_soon/);
  // Também vale para quem cutuca de volta numa tarefa dos dois.
  await nudge(b, coupleId, both.id);
  await expect(nudge(a, coupleId, both.id)).rejects.toThrow(/nudge_too_soon/);
});

test('não cutuca tarefa só minha, concluída, excluída ou de outro casal', async () => {
  const { a, b, coupleId } = await setup();
  const mine = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Minha', assignee_id: a });
  await expect(nudge(a, coupleId, mine.id)).rejects.toThrow(/nudge_self/);

  const done = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Feita', assignee_id: b, done_at: new Date().toISOString() });
  await expect(nudge(a, coupleId, done.id)).rejects.toThrow(/task_closed/);

  const gone = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Excluída', assignee_id: b });
  await admin(db, 'update public.tasks set deleted_at = now() where id = $1', [gone.id]);
  await expect(nudge(a, coupleId, gone.id)).rejects.toThrow(/task_closed/);

  const { c, coupleId: theirs } = await outsider(db);
  const theirTask = await insertRow<Row>(db, c, 'tasks', { couple_id: theirs, title: 'Da Carla' });
  await expect(nudge(a, coupleId, theirTask.id)).rejects.toThrow(/invalid_task/);
});

test('sozinho no espaço não tem quem cutucar', async () => {
  const solo = await newUser(db, { name: 'Dani' });
  const coupleId = await soloSpace(db, solo);
  const task = await insertRow<Row>(db, solo, 'tasks', { couple_id: coupleId, title: 'Sozinha' });
  await expect(nudge(solo, coupleId, task.id)).rejects.toThrow(/no_partner/);
});
