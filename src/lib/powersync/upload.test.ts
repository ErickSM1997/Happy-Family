import { UpdateType } from '@powersync/common';
import type { AbstractPowerSyncDatabase, CrudEntry } from '@powersync/common';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createUploader, isFatalUploadError } from './upload';

type Call = { table: string; action: string; payload?: unknown; options?: unknown; id?: unknown };
type Result = { error: { code?: string; message: string } | null };

/** Cliente do Supabase de mentira: registra as chamadas e responde com os resultados da fila. */
function fakeSupabase(results: Result[] = []) {
  const calls: Call[] = [];
  const next = async () => results.shift() ?? { error: null };
  const client = {
    from(table: string) {
      return {
        upsert: (payload: unknown, options: unknown) => {
          calls.push({ table, action: 'upsert', payload, options });
          return next();
        },
        update: (payload: unknown) => ({
          eq: (_col: string, id: unknown) => {
            calls.push({ table, action: 'update', payload, id });
            return next();
          },
        }),
        delete: () => ({
          eq: (_col: string, id: unknown) => {
            calls.push({ table, action: 'delete', id });
            return next();
          },
        }),
      };
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

function fakeDatabase(crud: CrudEntry[]) {
  const complete = jest.fn(async () => undefined);
  let taken = false;
  const db = {
    getNextCrudTransaction: async () => {
      if (taken) return null;
      taken = true;
      return { crud, complete, transactionId: 1 };
    },
  };
  return { db: db as unknown as AbstractPowerSyncDatabase, complete };
}

function entry(op: UpdateType, table: string, id: string, opData?: Record<string, unknown>): CrudEntry {
  return { clientId: 1, op, table, id, opData, transactionId: 1, toJSON: () => ({}), equals: () => false, toComparisonArray: () => [] };
}
const put = (table: string, id: string, data: Record<string, unknown>) => entry(UpdateType.PUT, table, id, data);
const patch = (table: string, id: string, data: Record<string, unknown>) => entry(UpdateType.PATCH, table, id, data);
const del = (table: string, id: string) => entry(UpdateType.DELETE, table, id);

test('envia PUT, PATCH e DELETE e conclui a transação', async () => {
  const { client, calls } = fakeSupabase();
  const { db, complete } = fakeDatabase([
    put('tasks', 't1', { title: 'Pagar a luz', couple_id: 'c1' }),
    patch('tasks', 't1', { done_at: '2026-11-07T12:00:00Z' }),
    del('list_items', 'i1'),
  ]);
  await createUploader(client)(db);
  expect(calls).toEqual([
    {
      table: 'tasks',
      action: 'upsert',
      payload: { id: 't1', title: 'Pagar a luz', couple_id: 'c1' },
      options: { onConflict: 'id', ignoreDuplicates: true },
    },
    { table: 'tasks', action: 'update', payload: { done_at: '2026-11-07T12:00:00Z' }, id: 't1' },
    { table: 'list_items', action: 'delete', id: 'i1' },
  ]);
  expect(complete).toHaveBeenCalledTimes(1);
});

test('recusa definitiva é registrada, não trava a fila e o resto sobe', async () => {
  const { client, calls } = fakeSupabase([{ error: { code: '23505', message: 'duplicate key' } }, { error: null }]);
  const { db, complete } = fakeDatabase([put('tasks', 't1', { title: 'A' }), put('tasks', 't2', { title: 'B' })]);
  const log = jest.fn();
  await createUploader(client, log)(db);
  expect(calls).toHaveLength(2);
  expect(complete).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith(expect.stringContaining('23505'));
});

test('erro de rede relança e não conclui (o PowerSync tenta de novo)', async () => {
  const { client } = fakeSupabase([{ error: { code: '', message: 'TypeError: fetch failed' } }]);
  const { db, complete } = fakeDatabase([put('tasks', 't1', { title: 'A' })]);
  await expect(createUploader(client)(db)).rejects.toEqual(expect.objectContaining({ message: 'TypeError: fetch failed' }));
  expect(complete).not.toHaveBeenCalled();
});

test('fila vazia não chama o servidor', async () => {
  const { client, calls } = fakeSupabase();
  const db = { getNextCrudTransaction: async () => null } as unknown as AbstractPowerSyncDatabase;
  await createUploader(client)(db);
  expect(calls).toEqual([]);
});

test.each([
  ['23505', true],
  ['23514', true],
  ['22P02', true],
  ['42501', true],
  ['P0001', true],
  ['PGRST204', true],
  ['PGRST102', true],
  ['PGRST301', false],
  ['PGRST000', false],
  ['08006', false],
  ['', false],
  [undefined, false],
])('isFatalUploadError(%s) = %s', (code, expected) => {
  expect(isFatalUploadError({ code })).toBe(expected);
});
