import { memoryDb } from '@/lib/powersync/test-db';

import { saveAnswer } from './answers-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

test('responder cria a linha e editar muda o texto da mesma linha', async () => {
  const db = memoryDb();
  const base = { coupleId: 'c1', userId: 'a', day: '2026-11-30', questionId: 30 };
  await saveAnswer(db, { ...base, text: '  Primeira versão  ' });
  await saveAnswer(db, { ...base, text: 'Segunda versão' });
  expect(await db.getAll('select couple_id, user_id, day, question_id, text from question_answers')).toEqual([
    { couple_id: 'c1', user_id: 'a', day: '2026-11-30', question_id: 30, text: 'Segunda versão' },
  ]);
});

test('editar só manda o texto (o servidor não aceita mudar outras colunas)', async () => {
  const db = memoryDb();
  const base = { coupleId: 'c1', userId: 'a', day: '2026-11-30', questionId: 30 };
  await saveAnswer(db, { ...base, text: 'Primeira' });
  const statements: string[] = [];
  const spy = { ...db, execute: (sql: string, params?: unknown[]) => (statements.push(sql), db.execute(sql, params)) } as typeof db;
  await saveAnswer(spy, { ...base, text: 'Segunda' });
  expect(statements).toEqual(['update question_answers set text = ? where id = ?']);
});
