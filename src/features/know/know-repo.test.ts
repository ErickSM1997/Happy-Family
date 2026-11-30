import { memoryDb } from '@/lib/powersync/test-db';

import { saveKnowCard } from './know-repo';

test('o cartão é um por pessoa: cria na primeira vez e depois só atualiza o que mudou', async () => {
  const db = memoryDb();
  await saveKnowCard(db, { coupleId: 'c1', userId: 'u1', fields: { coffee_order: ' Café com leite ', shoe_size: '38' } });
  await saveKnowCard(db, { coupleId: 'c1', userId: 'u1', fields: { shoe_size: '39', flowers: '' } });
  const rows = await db.getAll<Record<string, unknown>>('select id, user_id, coffee_order, shoe_size, flowers from know_cards');
  expect(rows).toEqual([{ id: 'u1', user_id: 'u1', coffee_order: 'Café com leite', shoe_size: '39', flowers: null }]);
});
