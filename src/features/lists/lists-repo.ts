// Gravações das listas no banco local (sobem pela fila do PowerSync).
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import type { ListItemRow } from '@/lib/powersync/schema';

import { KIND_ICON, type ListKind } from './model';

export type ListContext = { coupleId: string; userId: string };
export type ListInput = { id?: string; name: string; kind: ListKind; icon: string | null; checkedToEnd: boolean };
export type ItemInput = { title: string; quantity: string; note: string };

const now = () => new Date().toISOString();
const orNull = (text: string) => (text.trim() ? text.trim() : null);

export async function saveList(db: AbstractPowerSyncDatabase, input: ListInput, ctx: ListContext): Promise<string> {
  const values = [input.name.trim(), input.kind, input.icon ?? KIND_ICON[input.kind], input.checkedToEnd ? 1 : 0];
  if (input.id) {
    await db.execute('update lists set name = ?, kind = ?, icon = ?, checked_to_end = ? where id = ?', [...values, input.id]);
    return input.id;
  }
  const id = randomUUID();
  const stamp = now();
  await db.execute(
    'insert into lists (id, couple_id, created_by, created_at, updated_at, name, kind, icon, checked_to_end) values (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, ctx.coupleId, ctx.userId, stamp, stamp, ...values],
  );
  return id;
}

export async function setCheckedToEnd(db: AbstractPowerSyncDatabase, listId: string, on: boolean): Promise<void> {
  await db.execute('update lists set checked_to_end = ? where id = ?', [on ? 1 : 0, listId]);
}

export async function softDeleteList(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update lists set deleted_at = ? where id = ?', [now(), id]);
}

export async function restoreList(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update lists set deleted_at = null where id = ?', [id]);
}

/** Item novo vai para o fim da lista. */
export async function addItem(db: AbstractPowerSyncDatabase, listId: string, input: ItemInput, ctx: ListContext): Promise<string> {
  const { max } = await db.get<{ max: number | null }>(
    'select max(position) as max from list_items where list_id = ? and deleted_at is null',
    [listId],
  );
  const id = randomUUID();
  const stamp = now();
  await db.execute(
    `insert into list_items (id, couple_id, list_id, created_by, created_at, updated_at, title, quantity, note, position)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ctx.coupleId, listId, ctx.userId, stamp, stamp, input.title.trim(), orNull(input.quantity), orNull(input.note), (max ?? 0) + 1],
  );
  return id;
}

export async function saveItem(db: AbstractPowerSyncDatabase, id: string, input: ItemInput): Promise<void> {
  await db.execute('update list_items set title = ?, quantity = ?, note = ? where id = ?', [
    input.title.trim(),
    orNull(input.quantity),
    orNull(input.note),
    id,
  ]);
}

/** Marca (com quem marcou, para contar offline) ou desmarca. */
export async function toggleItem(db: AbstractPowerSyncDatabase, item: Pick<ListItemRow, 'id' | 'checked_at'>, userId: string): Promise<void> {
  const checking = !item.checked_at;
  await db.execute('update list_items set checked_at = ?, checked_by = ? where id = ?', [checking ? now() : null, checking ? userId : null, item.id]);
}

export async function moveItem(db: AbstractPowerSyncDatabase, id: string, position: number): Promise<void> {
  await db.execute('update list_items set position = ? where id = ?', [position, id]);
}

export async function uncheckAll(db: AbstractPowerSyncDatabase, listId: string): Promise<void> {
  await db.execute(
    'update list_items set checked_at = null where list_id = ? and checked_at is not null and deleted_at is null',
    [listId],
  );
}

export async function softDeleteItem(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update list_items set deleted_at = ? where id = ?', [now(), id]);
}

export async function restoreItem(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update list_items set deleted_at = null where id = ?', [id]);
}
