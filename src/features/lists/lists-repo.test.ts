import type { AbstractPowerSyncDatabase } from '@powersync/common';

import { addItem, saveList, toggleItem, uncheckAll } from './lists-repo';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'novo-id' }));

function fakeDb(maxPosition: number | null) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const db = {
    execute: jest.fn(async (sql: string, params: unknown[] = []) => void calls.push({ sql, params })),
    get: jest.fn(async () => ({ max: maxPosition })),
  };
  return { db: db as unknown as AbstractPowerSyncDatabase, calls };
}
const ctx = { coupleId: 'c1', userId: 'a' };

test('item novo entra no fim da lista', async () => {
  const { db, calls } = fakeDb(4);
  await addItem(db, 'l1', { title: ' Café ', quantity: '2 pacotes', note: '' }, ctx);
  expect(calls[0]?.params).toEqual(expect.arrayContaining(['novo-id', 'c1', 'l1', 'Café', '2 pacotes', null, 5]));
});

test('primeiro item da lista fica na posição 1', async () => {
  const { db, calls } = fakeDb(null);
  await addItem(db, 'l1', { title: 'Leite', quantity: '', note: '' }, ctx);
  expect(calls[0]?.params).toEqual(expect.arrayContaining([1]));
});

test('marcar e desmarcar', async () => {
  const { db, calls } = fakeDb(null);
  await toggleItem(db, { id: 'i1', checked_at: null }, 'a');
  await toggleItem(db, { id: 'i1', checked_at: '2026-11-08T00:00:00Z' }, 'a');
  expect(calls[0]?.sql).toBe('update list_items set checked_at = ?, checked_by = ? where id = ?');
  expect(calls[0]?.params).toEqual([expect.any(String), 'a', 'i1']);
  expect(calls[1]?.params).toEqual([null, null, 'i1']);
});

test('desmarcar tudo só mexe nos marcados da lista', async () => {
  const { db, calls } = fakeDb(null);
  await uncheckAll(db, 'l1');
  expect(calls[0]).toEqual({
    sql: 'update list_items set checked_at = null where list_id = ? and checked_at is not null and deleted_at is null',
    params: ['l1'],
  });
});

test('lista nova usa o ícone do tipo quando não escolheram outro', async () => {
  const { db, calls } = fakeDb(null);
  await saveList(db, { name: 'Mercado', kind: 'grocery', icon: null, checkedToEnd: true }, ctx);
  expect(calls[0]?.params).toEqual(expect.arrayContaining(['Mercado', 'grocery', 'cart', 1]));
});
