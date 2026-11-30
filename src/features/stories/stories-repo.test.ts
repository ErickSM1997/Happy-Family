import { memoryDb } from '@/lib/powersync/test-db';

import { addStoryPhoto, saveStory } from './stories-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

test('criar e depois editar a história usa a mesma linha; fotos entram em ordem', async () => {
  const db = memoryDb();
  const base = { coupleId: 'c1', userId: 'u1', title: ' Primeira viagem ', happenedOn: '2025-01-20', body: '', place: 'Paraty' };
  const id = await saveStory(db, base);
  await saveStory(db, { ...base, id, title: 'Primeira viagem juntos', body: 'Choveu e foi ótimo.' });
  expect(await db.getAll('select title, happened_on, body, place, created_by from stories')).toEqual([
    { title: 'Primeira viagem juntos', happened_on: '2025-01-20', body: 'Choveu e foi ótimo.', place: 'Paraty', created_by: 'u1' },
  ]);

  await addStoryPhoto(db, { storyId: id, coupleId: 'c1', userId: 'u1', path: 'c1/stories/a.jpg', width: 1600, height: 900 });
  await addStoryPhoto(db, { storyId: id, coupleId: 'c1', userId: 'u1', path: 'c1/stories/b.jpg', width: 900, height: 1600 });
  expect(await db.getAll('select storage_path, position from story_photos order by position')).toEqual([
    { storage_path: 'c1/stories/a.jpg', position: 0 },
    { storage_path: 'c1/stories/b.jpg', position: 1 },
  ]);
});
