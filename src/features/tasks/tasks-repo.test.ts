import type { AbstractPowerSyncDatabase } from '@powersync/common';

import type { TaskRow } from '@/lib/powersync/schema';

import { completeTask, nudgeTask, saveTask, validateTask } from './tasks-repo';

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

test('concluir tarefa repetida marca feita e cria a próxima da série', async () => {
  const { db, calls } = fakeDb();
  await completeTask(db, base, ctx);
  expect(calls[0]?.sql).toBe('update tasks set done_at = ? where id = ?');
  expect(calls[1]?.sql).toMatch(/^insert into tasks/);
  expect(calls[1]?.params).toEqual(expect.arrayContaining(['Lavar roupa', 'b', '2026-11-15', 'weekly', 't1']));
});

test('a próxima de uma série usa a data da primeira para não escorregar o dia', async () => {
  const { db, calls } = fakeDb('2026-01-31');
  await completeTask(db, { ...base, id: 't2', series_id: 't1', due_date: '2026-02-28', repeat: 'monthly' }, ctx);
  expect(calls[1]?.params).toEqual(expect.arrayContaining(['2026-03-31', 't1']));
});

test('concluir tarefa simples só marca feita', async () => {
  const { db, calls } = fakeDb();
  await completeTask(db, { ...base, repeat: 'none' }, ctx);
  expect(calls).toHaveLength(1);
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
