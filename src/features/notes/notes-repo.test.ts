import { memoryDb } from '@/lib/powersync/test-db';

import { createNote, softDeleteNote } from './notes-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

test('recado guarda o texto sem espaços nas pontas e quem escreveu', async () => {
  const db = memoryDb();
  const id = await createNote(db, { coupleId: 'c1', userId: 'u1', text: '  Bom dia, amor  ' });
  expect(await db.get('select couple_id, created_by, text, deleted_at from notes where id = ?', [id])).toEqual({
    couple_id: 'c1',
    created_by: 'u1',
    text: 'Bom dia, amor',
    deleted_at: null,
  });
  await softDeleteNote(db, id);
  expect(await db.get<{ deleted_at: string | null }>('select deleted_at from notes where id = ?', [id])).not.toEqual({ deleted_at: null });
});
