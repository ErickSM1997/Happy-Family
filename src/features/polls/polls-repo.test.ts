import { memoryDb } from '@/lib/powersync/test-db';

import { castVote, createPoll } from './polls-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

test('criar grava a enquete e as opções na ordem, sem as vazias', async () => {
  const db = memoryDb();
  const id = await createPoll(db, { coupleId: 'c1', question: ' Pizza ou hambúrguer? ', options: ['Pizza', '', 'Hambúrguer'] });
  expect(await db.getAll('select id, couple_id, question from polls')).toEqual([{ id, couple_id: 'c1', question: 'Pizza ou hambúrguer?' }]);
  expect(await db.getAll('select poll_id, label, position from poll_options order by position')).toEqual([
    { poll_id: id, label: 'Pizza', position: 0 },
    { poll_id: id, label: 'Hambúrguer', position: 1 },
  ]);
});

test('votar de novo troca a opção na mesma linha', async () => {
  const db = memoryDb();
  await castVote(db, { pollId: 'p1', coupleId: 'c1', userId: 'a', optionId: 'o1' });
  await castVote(db, { pollId: 'p1', coupleId: 'c1', userId: 'a', optionId: 'o2' });
  expect(await db.getAll('select poll_id, user_id, option_id from poll_votes')).toEqual([{ poll_id: 'p1', user_id: 'a', option_id: 'o2' }]);
});
