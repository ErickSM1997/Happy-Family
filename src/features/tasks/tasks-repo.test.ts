import type { AbstractPowerSyncDatabase } from '@powersync/common';

import type { TaskRow } from '@/lib/powersync/schema';
import { memoryDb } from '@/lib/powersync/test-db';

import { completeTask, nudgeTask, reopenTask, saveTask, validateTask } from './tasks-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

function fakeDb(anchor: string | null = null) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const run = async (sql: string, params: unknown[] = []) => void calls.push({ sql, params });
  const db = {
    execute: jest.fn(run),
    getOptional: jest.fn(async () => (anchor ? { due_date: anchor } : null)),
    writeTransaction: jest.fn(async (fn: (tx: { execute: typeof run }) => Promise<void>) => fn({ execute: run })),
  };
  return { db: db as unknown as AbstractPowerSyncDatabase, calls };
}

const base: TaskRow = {
  id: 't1',
  couple_id: 'c1',
  created_by: 'a',
  created_at: '2026-11-01T00:00:00Z',
  effort: 2,
  rotation: 'none',
  logged: 0,
  updated_at: '2026-11-01T00:00:00Z',
  deleted_at: null,
  title: 'Lavar roupa',
  note: null,
  assignee_id: 'b',
  due_date: '2026-11-08',
  repeat: 'weekly',
  repeat_interval: 1,
  series_id: null,
  done_at: null,
  done_by: null,
};
const ctx = { coupleId: 'c1', userId: 'a' };

async function withTask(db: AbstractPowerSyncDatabase, task: Partial<TaskRow> & { id: string }): Promise<TaskRow> {
  const row = { ...base, ...task };
  const columns = Object.keys(row);
  await db.execute(`insert into tasks (${columns.join(', ')}) values (${columns.map(() => '?').join(', ')})`, Object.values(row));
  return row;
}

test('concluir tarefa repetida marca feita e cria a próxima da série', async () => {
  const db = memoryDb();
  await completeTask(db, await withTask(db, { id: 't1' }), ctx);
  expect(await db.get('select done_at is not null as done from tasks where id = ?', ['t1'])).toEqual({ done: 1 });
  expect(await db.getAll('select title, assignee_id, due_date, repeat, series_id, done_at from tasks where id <> ?', ['t1'])).toEqual([
    { title: 'Lavar roupa', assignee_id: 'b', due_date: '2026-11-15', repeat: 'weekly', series_id: 't1', done_at: null },
  ]);
});

test('a próxima de uma série usa a data da primeira para não escorregar o dia', async () => {
  const db = memoryDb();
  await withTask(db, { id: 't1', due_date: '2026-01-31', repeat: 'monthly', done_at: '2026-01-31T10:00:00Z' });
  await completeTask(db, await withTask(db, { id: 't2', series_id: 't1', due_date: '2026-02-28', repeat: 'monthly' }), ctx);
  expect(await db.getAll('select due_date, series_id from tasks where id not in (?, ?)', ['t1', 't2'])).toEqual([
    { due_date: '2026-03-31', series_id: 't1' },
  ]);
});

test('concluir tarefa simples só marca feita', async () => {
  const db = memoryDb();
  await completeTask(db, await withTask(db, { id: 't1', repeat: 'none' }), ctx);
  expect(await db.getAll('select id, done_at is not null as done from tasks')).toEqual([{ id: 't1', done: 1 }]);
});

test('concluir de novo (toque duplo, ou reabrir e concluir) não cria outra "próxima"', async () => {
  const db = memoryDb();
  await db.execute(
    "insert into tasks (id, couple_id, title, assignee_id, due_date, repeat, repeat_interval) values ('t1', 'c1', 'Lavar roupa', 'b', '2026-11-08', 'weekly', 1)",
  );
  const row = () => db.get<TaskRow>('select * from tasks where id = ?', ['t1']);
  const nexts = () => db.getAll('select due_date, done_at from tasks where series_id = ? and deleted_at is null', ['t1']);

  // Toque duplo: a tela ainda tem a tarefa sem done_at quando o segundo toque chega.
  const stale = await row();
  await completeTask(db, stale, ctx);
  await completeTask(db, stale, ctx);
  expect(await nexts()).toEqual([{ due_date: '2026-11-15', done_at: null }]);

  // Reabrir e concluir de novo reaproveita a próxima que já existe.
  await reopenTask(db, 't1');
  await completeTask(db, await row(), ctx);
  expect(await nexts()).toEqual([{ due_date: '2026-11-15', done_at: null }]);
  expect((await row()).done_at).not.toBeNull();
});

test('cutucar grava a cutucada da tarefa no casal', async () => {
  const { db, calls } = fakeDb();
  await nudgeTask(db, base, ctx);
  expect(calls[0]?.sql).toMatch(/^insert into task_nudges/);
  expect(calls[0]?.params).toEqual(expect.arrayContaining(['c1', 't1', 'a']));
});

test('valida título e data da repetição', () => {
  const ok = { title: 'Pagar a luz', note: '', assigneeId: null, dueDate: null, repeat: 'none' as const, repeatInterval: 1 };
  expect(validateTask(ok)).toEqual({});
  expect(validateTask({ ...ok, title: ' ' })).toEqual({ title: 'required' });
  expect(validateTask({ ...ok, repeat: 'weekly' })).toEqual({ dueDate: 'requiredForRepeat' });
});

test('salvar tarefa nova grava no casal com quem criou', async () => {
  const { db, calls } = fakeDb();
  const id = await saveTask(db, { title: ' Pagar a luz ', note: '', assigneeId: 'b', dueDate: '2026-11-10', repeat: 'none', repeatInterval: 1 }, ctx);
  expect(id).toMatch(/^id-/);
  expect(calls[0]?.params).toEqual(expect.arrayContaining([id, 'c1', 'a', 'Pagar a luz', 'b', '2026-11-10', null]));
});
