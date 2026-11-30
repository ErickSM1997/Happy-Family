import type { Client } from 'pg';

import { admin, connect, first, insertRow, pairedCouple, query } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Outbox = { type: string; data: Record<string, unknown>; url: string };
const CONNECTION_TYPES = ['daily_question', 'question_answered', 'poll_created', 'poll_closed', 'idea_match', 'plan_scheduled', 'note_new'];

const outbox = async (userId: string): Promise<Outbox[]> =>
  admin<Outbox>(
    db,
    'select type, data, url from public.notification_outbox where user_id = $1 and type = any($2) order by id',
    [userId, CONNECTION_TYPES],
  );
const setPrefs = (userId: string, patch: string) => admin(db, `update public.notification_prefs set ${patch} where id = $1`, [userId]);

async function answer(userId: string, coupleId: string, text: string) {
  const { day, question_id } = first(
    await admin<{ day: string; question_id: number }>(
      db,
      'select app.couple_today($1) as day, app.question_for_day($1, app.couple_today($1)) as question_id',
      [coupleId],
    ),
  );
  return insertRow(db, userId, 'question_answers', { couple_id: coupleId, day, question_id, text });
}

test('seu par respondeu (sem o texto)', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await answer(a, coupleId, 'Segredo da Ana');
  const [notice] = await outbox(b);
  expect(notice).toEqual({ type: 'question_answered', data: { actor: 'Ana', revealed: false }, url: '/question' });
  expect(JSON.stringify(await outbox(b))).not.toContain('Segredo');
  expect(await outbox(a)).toEqual([]);
});

test('liberou as duas: avisa quem respondeu primeiro', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await answer(a, coupleId, 'Resposta da Ana');
  await answer(b, coupleId, 'Resposta do Bruno');
  expect(await outbox(a)).toEqual([{ type: 'question_answered', data: { actor: 'Bruno', revealed: true }, url: '/question' }]);
  expect(JSON.stringify(await outbox(a))).not.toContain('Resposta do Bruno');
});

test('pergunta do dia no horário escolhido, só para quem não respondeu', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await setPrefs(b, `question_time = '21:30'`);
  await answer(a, coupleId, 'Já respondi');
  const at = async (time: string) =>
    first(
      await admin<{ at: string }>(
        db,
        `select ((app.couple_today($1) + $2::time) at time zone 'America/Sao_Paulo') as at`,
        [coupleId, time],
      ),
    ).at;
  const enqueue = async (time: string) => admin(db, 'select app.enqueue_due_reminders($1::timestamptz)', [await at(time)]);

  const daily = async (who: string) => (await outbox(who)).filter((n) => n.type === 'daily_question');
  await enqueue('20:05');
  expect(await daily(b)).toEqual([]);
  await enqueue('21:35');
  await enqueue('21:40');
  const { text } = first(
    await admin<{ text: string }>(
      db,
      `select q.texts->>'pt-BR' as text from public.questions q where q.id = app.question_for_day($1, app.couple_today($1))`,
      [coupleId],
    ),
  );
  expect(await daily(b)).toEqual([{ type: 'daily_question', data: { question: text }, url: '/question' }]);
  // Ana já respondeu: nada para ela, nem no horário dela (20:00).
  expect(await daily(a)).toEqual([]);
});

test('enquete nova e votação encerrada', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const poll = await insertRow<{ id: string }>(db, a, 'polls', { couple_id: coupleId, question: 'Pizza ou hambúrguer?' });
  const pizza = await insertRow<{ id: string }>(db, a, 'poll_options', { poll_id: poll.id, couple_id: coupleId, label: 'Pizza', position: 0 });
  await insertRow(db, a, 'poll_options', { poll_id: poll.id, couple_id: coupleId, label: 'Hambúrguer', position: 1 });
  expect(await outbox(b)).toEqual([
    { type: 'poll_created', data: { actor: 'Ana', question: 'Pizza ou hambúrguer?' }, url: `/poll/${poll.id}` },
  ]);
  await insertRow(db, b, 'poll_votes', { poll_id: poll.id, couple_id: coupleId, option_id: pizza.id });
  await insertRow(db, a, 'poll_votes', { poll_id: poll.id, couple_id: coupleId, option_id: pizza.id });
  expect((await outbox(b)).map((n) => n.type)).toEqual(['poll_created', 'poll_closed']);
  expect((await outbox(b))[1]).toEqual({ type: 'poll_closed', data: { question: 'Pizza ou hambúrguer?' }, url: `/poll/${poll.id}` });
  expect(await outbox(a)).toEqual([]);
});

test('match avisa os dois; curtida sozinha não avisa ninguém', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await insertRow(db, a, 'idea_swipes', { couple_id: coupleId, idea_id: 4, liked: true });
  expect(await outbox(b)).toEqual([]);
  expect(await outbox(a)).toEqual([]);
  await insertRow(db, b, 'idea_swipes', { couple_id: coupleId, idea_id: 4, liked: true });
  const { id } = first(await query<{ id: string }>(db, a, 'select id from public.plans'));
  for (const who of [a, b]) {
    expect(await outbox(who)).toEqual([
      { type: 'idea_match', data: { title: 'Noite de jogos de tabuleiro' }, url: `/plan/${id}` },
    ]);
  }
});

test('plano marcado avisa o par', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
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
  const plan = await insertRow<{ id: string }>(db, a, 'plans', { couple_id: coupleId, idea_id: 7, title: 'Karaokê na sala', event_id: event.id });
  expect(await outbox(b)).toEqual([
    {
      type: 'plan_scheduled',
      data: { actor: 'Ana', title: 'Karaokê na sala', date: '2026-12-12', time: '20:00' },
      url: `/plan/${plan.id}`,
    },
  ]);
  expect(await outbox(a)).toEqual([]);
});

test('recado novo avisa o par, com um trecho curto', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const long = `Bom dia, amor! ${'Você é demais. '.repeat(20)}`.trim();
  await insertRow(db, a, 'notes', { couple_id: coupleId, text: long });
  const [notice] = await outbox(b);
  expect(notice).toMatchObject({ type: 'note_new', data: { actor: 'Ana' }, url: '/notes' });
  expect(String(notice?.data.preview).length).toBeLessThanOrEqual(120);
  expect(long.startsWith(String(notice?.data.preview).replace(/…$/, ''))).toBe(true);
});

test('cada chave desliga o seu tipo', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await setPrefs(b, 'note_new = false, poll_created = false, question_answered = false');
  await insertRow(db, a, 'notes', { couple_id: coupleId, text: 'Oi!' });
  await insertRow(db, a, 'polls', { couple_id: coupleId, question: 'Cinema ou série?' });
  await answer(a, coupleId, 'Resposta');
  expect(await outbox(b)).toEqual([]);
});
