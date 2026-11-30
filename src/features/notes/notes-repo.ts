import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

export const NOTE_MAX = 1000;

/** Deixa um recado para o par; fica salvo no aparelho na hora. */
export async function createNote(db: AbstractPowerSyncDatabase, input: { coupleId: string; userId: string; text: string }): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.execute('insert into notes (id, couple_id, created_by, text, created_at, updated_at) values (?, ?, ?, ?, ?, ?)', [
    id,
    input.coupleId,
    input.userId,
    input.text.trim(),
    now,
    now,
  ]);
  return id;
}

/** Apaga (ou desfaz, com restore) um recado. */
export async function softDeleteNote(db: AbstractPowerSyncDatabase, id: string, deleted = true): Promise<void> {
  await db.execute('update notes set deleted_at = ? where id = ?', [deleted ? new Date().toISOString() : null, id]);
}
