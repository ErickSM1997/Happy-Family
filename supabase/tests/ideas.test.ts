import type { Client } from 'pg';

import { admin, beginAs, connect, first, insertRow, outsider, pairedCouple, query, soloCouple } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Plan = {
  id: string;
  couple_id: string;
  idea_id: number | null;
  couple_idea_id: string | null;
  title: string;
  matched_at: string | null;
  event_id: string | null;
  done_at: string | null;
  review: string | null;
};
type Swipe = { id: string; user_id: string; idea_id: number; liked: boolean };

function swipe(userId: string, coupleId: string, ideaId: number, liked = true) {
  return insertRow<Swipe>(db, userId, 'idea_swipes', { couple_id: coupleId, idea_id: ideaId, liked });
}

async function plansOf(userId: string): Promise<Plan[]> {
  return query<Plan>(db, userId, 'select * from public.plans where deleted_at is null order by created_at');
}

test('curtida é só de quem curtiu', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await swipe(a, coupleId, 1);
  await swipe(a, coupleId, 2, false);
  expect(await query(db, a, 'select idea_id, liked from public.idea_swipes order by idea_id')).toEqual([
    { idea_id: 1, liked: true },
    { idea_id: 2, liked: false },
  ]);
  expect(await query(db, b, 'select * from public.idea_swipes')).toEqual([]);
});

test('uma curtida sozinha não cria nada no casal', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await swipe(a, coupleId, 3);
  expect(await plansOf(a)).toEqual([]);
  expect(await plansOf(b)).toEqual([]);
});

test('os dois curtem: um plano para o casal, com o título da ideia', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await swipe(a, coupleId, 4);
  await swipe(b, coupleId, 4);
  const [plan] = await plansOf(b);
  expect(plan).toMatchObject({ couple_id: coupleId, idea_id: 4, title: 'Noite de jogos de tabuleiro', event_id: null });
  expect(plan?.matched_at).not.toBeNull();
  expect(await plansOf(a)).toHaveLength(1);
});

test('curtidas simultâneas criam um plano', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const insert = 'insert into public.idea_swipes (couple_id, idea_id, liked) values ($1, 5, true)';
  const ana = await beginAs(a);
  const bruno = await beginAs(b);
  try {
    await ana.query(insert, [coupleId]);
    const pending = bruno.query(insert, [coupleId]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await ana.query('commit');
    await pending;
    await bruno.query('commit');
  } finally {
    await ana.end();
    await bruno.end();
  }
  expect(await plansOf(a)).toHaveLength(1);
});

test('dispensar não dá match; mudar de ideia depois dá', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await swipe(a, coupleId, 6);
  const no = await swipe(b, coupleId, 6, false);
  expect(await plansOf(a)).toEqual([]);
  await query(db, b, 'update public.idea_swipes set liked = true where id = $1', [no.id]);
  expect(await plansOf(a)).toHaveLength(1);
});

test('plano liga a um evento do mesmo casal; agendar direto e registrar como foi', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const other = await outsider(db);
  const plan = await insertRow<Plan>(db, a, 'plans', { couple_id: coupleId, idea_id: 7, title: 'Karaokê na sala' });
  expect(plan.matched_at).toBeNull();

  const event = await insertRow<{ id: string }>(db, a, 'events', {
    couple_id: coupleId,
    title: 'Karaokê na sala',
    kind: 'plan',
    start_date: '2026-12-12',
    start_time: '20:00',
    end_date: '2026-12-12',
    end_time: '22:00',
    timezone: 'America/Sao_Paulo',
  });
  await query(db, a, 'update public.plans set event_id = $1 where id = $2', [event.id, plan.id]);
  await query(db, b, `update public.plans set done_at = now(), review = $1 where id = $2`, ['Cantamos até ficar sem voz.', plan.id]);
  expect(first(await plansOf(a))).toMatchObject({ event_id: event.id, review: 'Cantamos até ficar sem voz.' });

  const foreign = await insertRow<{ id: string }>(db, other.c, 'events', {
    couple_id: other.coupleId,
    title: 'Evento de outro casal',
    start_date: '2026-12-12',
    end_date: '2026-12-12',
    timezone: 'America/Sao_Paulo',
  });
  await expect(query(db, a, 'update public.plans set event_id = $1 where id = $2', [foreign.id, plan.id])).rejects.toThrow(
    'plan_event_mismatch',
  );
  await expect(query(db, a, 'update public.plans set matched_at = now() where id = $1', [plan.id])).rejects.toMatchObject({
    code: '42501',
  });
});

test('ideias próprias são do casal, e um plano pode vir delas', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const idea = await insertRow<{ id: string; created_by: string }>(db, a, 'couple_ideas', {
    couple_id: coupleId,
    title: 'Aula de cerâmica',
    note: 'Aquela perto do trabalho dela',
    place: 'out',
  });
  expect(idea.created_by).toBe(a);
  expect(await query(db, b, 'select title from public.couple_ideas')).toEqual([{ title: 'Aula de cerâmica' }]);
  const plan = await insertRow<Plan>(db, b, 'plans', { couple_id: coupleId, couple_idea_id: idea.id, title: 'Aula de cerâmica' });
  expect(plan.couple_idea_id).toBe(idea.id);
  await expect(
    insertRow(db, b, 'plans', { couple_id: coupleId, title: 'Sem origem' }),
  ).rejects.toThrow();
  await expect(
    insertRow(db, b, 'plans', { couple_id: coupleId, idea_id: 1, couple_idea_id: idea.id, title: 'Duas origens' }),
  ).rejects.toThrow();
});

test('quem é de fora não vê nada; sozinho não desliza nem marca plano', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await swipe(a, coupleId, 8);
  await swipe(b, coupleId, 8);
  await insertRow(db, a, 'couple_ideas', { couple_id: coupleId, title: 'Ideia nossa', place: 'home' });
  const { c } = await outsider(db);
  expect(await query(db, c, 'select * from public.plans')).toEqual([]);
  expect(await query(db, c, 'select * from public.couple_ideas')).toEqual([]);
  expect(await query(db, c, 'select * from public.idea_swipes')).toEqual([]);

  const solo = await soloCouple(db);
  await expect(swipe(solo.s, solo.coupleId, 9)).rejects.toThrow('ideas_need_partner');
  await expect(insertRow(db, solo.s, 'plans', { couple_id: solo.coupleId, idea_id: 9, title: 'Sozinha' })).rejects.toThrow(
    'ideas_need_partner',
  );
  // Ideia própria funciona sozinho (vai junto quando o par entrar).
  await insertRow(db, solo.s, 'couple_ideas', { couple_id: solo.coupleId, title: 'Para quando ele chegar', place: 'talk' });
  const { n } = first(await admin<{ n: number }>(db, 'select count(*)::int as n from public.couple_ideas where couple_id = $1', [solo.coupleId]));
  expect(n).toBe(1);
});
