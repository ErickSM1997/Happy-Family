import { memoryDb } from '@/lib/powersync/test-db';

import { createCoupleIdea, finishPlan, schedulePlan, swipeIdea } from './ideas-repo';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));

const ctx = { coupleId: 'c1', timezone: 'America/Sao_Paulo' };

test('agendar um plano existente cria o evento e liga ao plano', async () => {
  const db = memoryDb();
  await db.execute("insert into plans (id, couple_id, idea_id, title, matched_at) values ('p1', 'c1', 7, 'Karaokê na sala', '2026-11-30T10:00:00Z')");
  const planId = await schedulePlan(db, { ...ctx, planId: 'p1', title: 'Karaokê na sala', date: '2026-12-12', time: '20:00' });
  expect(planId).toBe('p1');
  const event = await db.get<{ id: string; kind: string; title: string; start_date: string; start_time: string; end_time: string; owner_id: string | null; timezone: string }>(
    'select * from events',
  );
  expect(event).toMatchObject({
    kind: 'plan',
    title: 'Karaokê na sala',
    start_date: '2026-12-12',
    start_time: '20:00:00',
    end_time: '22:00:00',
    owner_id: null,
    timezone: 'America/Sao_Paulo',
  });
  expect(await db.get('select event_id from plans where id = ?', ['p1'])).toEqual({ event_id: event.id });
});

test('agendar direto do catálogo cria plano e evento juntos', async () => {
  const db = memoryDb();
  const planId = await schedulePlan(db, { ...ctx, ideaId: 3, title: 'Piquenique no chão da sala', date: '2026-12-13', time: '23:30' });
  const plan = await db.get<{ idea_id: number; title: string; event_id: string }>('select * from plans where id = ?', [planId]);
  expect(plan).toMatchObject({ idea_id: 3, title: 'Piquenique no chão da sala' });
  // Termina depois da meia-noite: o fim cai no dia seguinte.
  expect(await db.get('select end_date, end_time from events where id = ?', [plan.event_id])).toEqual({
    end_date: '2026-12-14',
    end_time: '01:30:00',
  });
});

test('como foi: marca feito com uma linha', async () => {
  const db = memoryDb();
  await db.execute("insert into plans (id, couple_id, idea_id, title) values ('p1', 'c1', 7, 'Karaokê')");
  await finishPlan(db, 'p1', '  Cantamos até ficar sem voz.  ');
  const plan = await db.get<{ done_at: string | null; review: string }>('select done_at, review from plans');
  expect(plan.review).toBe('Cantamos até ficar sem voz.');
  expect(plan.done_at).not.toBeNull();
});

test('curtir e depois mudar de ideia usa a mesma linha; ideia própria vai para o casal', async () => {
  const db = memoryDb();
  await swipeIdea(db, { coupleId: 'c1', userId: 'a', ideaId: 5, liked: false });
  await swipeIdea(db, { coupleId: 'c1', userId: 'a', ideaId: 5, liked: true });
  expect(await db.getAll('select idea_id, liked from idea_swipes')).toEqual([{ idea_id: 5, liked: 1 }]);
  await createCoupleIdea(db, { coupleId: 'c1', title: ' Aula de cerâmica ', note: '', place: 'out' });
  expect(await db.getAll('select couple_id, title, note, place from couple_ideas')).toEqual([
    { couple_id: 'c1', title: 'Aula de cerâmica', note: null, place: 'out' },
  ]);
});
