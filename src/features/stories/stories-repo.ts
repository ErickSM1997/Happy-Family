import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import type { CivilDate } from '@/lib/dates/civil';

export const MAX_STORY_PHOTOS = 10;

type StoryInput = { id?: string; coupleId: string; userId: string; title: string; happenedOn: CivilDate; body: string; place: string };

/** Cria ou edita uma história (texto, dia e lugar). Devolve o id. */
export async function saveStory(db: AbstractPowerSyncDatabase, input: StoryInput): Promise<string> {
  const now = new Date().toISOString();
  const values = [input.title.trim(), input.happenedOn, input.body.trim() || null, input.place.trim() || null];
  if (input.id) {
    await db.execute('update stories set title = ?, happened_on = ?, body = ?, place = ?, updated_at = ? where id = ?', [...values, now, input.id]);
    return input.id;
  }
  const id = randomUUID();
  await db.execute(
    'insert into stories (id, couple_id, created_by, title, happened_on, body, place, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, input.coupleId, input.userId, ...values, now, now],
  );
  return id;
}

/** Apaga (ou desfaz) uma história. */
export async function softDeleteStory(db: AbstractPowerSyncDatabase, id: string, deleted = true): Promise<void> {
  await db.execute('update stories set deleted_at = ? where id = ?', [deleted ? new Date().toISOString() : null, id]);
}

/** Liga uma foto já enviada à história, no fim da fila. */
export async function addStoryPhoto(
  db: AbstractPowerSyncDatabase,
  input: { storyId: string; coupleId: string; userId: string; path: string; width: number; height: number },
): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.writeTransaction(async (tx) => {
    const last = await tx.getOptional<{ next: number | null }>(
      'select max(position) + 1 as next from story_photos where story_id = ? and deleted_at is null',
      [input.storyId],
    );
    await tx.execute(
      'insert into story_photos (id, story_id, couple_id, created_by, storage_path, width, height, position, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, input.storyId, input.coupleId, input.userId, input.path, input.width, input.height, last?.next ?? 0, now, now],
    );
  });
  return id;
}

/** Tira uma foto da história. */
export async function removeStoryPhoto(db: AbstractPowerSyncDatabase, id: string): Promise<void> {
  await db.execute('update story_photos set deleted_at = ? where id = ?', [new Date().toISOString(), id]);
}
