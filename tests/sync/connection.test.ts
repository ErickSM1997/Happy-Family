// Fase 3: o que é segredo até os dois participarem nunca chega ao aparelho do par.
// Rodar: npm run stack:start && npm run test:sync
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import pg from 'pg';

import { type Device, device, newCouple, nowIso, soloPerson, stackEnv, uuid, waitFor } from './support.ts';

const devices: Device[] = [];
const sql = new pg.Client({ connectionString: stackEnv().dbUrl });
await sql.connect();

after(async () => {
  for (const d of devices) await d.close().catch(() => undefined);
  await sql.end();
});

async function open(userId: string) {
  const d = await device(userId);
  devices.push(d);
  return d;
}

/** Dia e pergunta de hoje no fuso do casal, como o servidor calcula. */
async function today(coupleId: string): Promise<{ day: string; questionId: number }> {
  const { rows } = await sql.query(
    'select app.couple_today($1)::text as day, app.question_for_day($1, app.couple_today($1)) as question_id',
    [coupleId],
  );
  return { day: rows[0].day as string, questionId: rows[0].question_id as number };
}

async function answer(d: Device, userId: string, coupleId: string, text: string) {
  const { day, questionId } = await today(coupleId);
  await d.db.execute(
    'insert into question_answers (id, couple_id, user_id, day, question_id, text, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)',
    [uuid(), coupleId, userId, day, questionId, text, nowIso(), nowIso()],
  );
}

const count = async (d: Device, table: string) =>
  ((await d.db.get<{ n: number }>(`select count(*) as n from ${table}`)) as { n: number }).n;

test('o aparelho do par nunca recebe minha resposta, meu voto nem minha curtida', async () => {
  const { a, b, coupleId } = await newCouple();
  const ana = await open(a);
  const bruno = await open(b);

  await answer(ana, a, coupleId, 'Segredo da Ana');
  const pollId = uuid();
  const pizza = uuid();
  await ana.db.writeTransaction(async (tx) => {
    await tx.execute('insert into polls (id, couple_id, question) values (?, ?, ?)', [pollId, coupleId, 'Pizza ou hambúrguer?']);
    await tx.execute('insert into poll_options (id, poll_id, couple_id, label, position) values (?, ?, ?, ?, 0)', [pizza, pollId, coupleId, 'Pizza']);
    await tx.execute('insert into poll_options (id, poll_id, couple_id, label, position) values (?, ?, ?, ?, 1)', [uuid(), pollId, coupleId, 'Hambúrguer']);
  });
  await ana.db.execute('insert into poll_votes (id, poll_id, couple_id, user_id, option_id) values (?, ?, ?, ?, ?)', [uuid(), pollId, coupleId, a, pizza]);
  await ana.db.execute('insert into idea_swipes (id, couple_id, user_id, idea_id, liked) values (?, ?, ?, 1, 1)', [uuid(), coupleId, a]);
  await ana.drained();

  // O Bruno recebe o que é do casal: quem respondeu e quem votou, sem o conteúdo.
  await waitFor(
    async () => (await bruno.db.getOptional('select id from polls where id = ? and voted_1_at is not null', [pollId])) !== null,
    5000,
    'enquete com o voto da Ana marcado',
  );
  await waitFor(async () => (await count(bruno, 'daily_questions')) === 1, 5000, 'pergunta de hoje no Bruno');
  const row = await bruno.db.get<{ answered_1_at: string | null; answer_1: string | null }>('select answered_1_at, answer_1 from daily_questions');
  assert.notEqual(row.answered_1_at, null);
  assert.equal(row.answer_1, null);
  assert.equal(await count(bruno, 'question_answers'), 0);
  assert.equal(await count(bruno, 'poll_votes'), 0);
  assert.equal(await count(bruno, 'idea_swipes'), 0);
  assert.equal(await count(bruno, 'plans'), 0);
  const poll = await bruno.db.get<{ vote_1_option: string | null }>('select vote_1_option from polls where id = ?', [pollId]);
  assert.equal(poll.vote_1_option, null);
});

test('a revelação e o match chegam aos dois em segundos', async () => {
  const { a, b, coupleId } = await newCouple();
  const ana = await open(a);
  const bruno = await open(b);
  await answer(ana, a, coupleId, 'Resposta da Ana');
  await ana.db.execute('insert into idea_swipes (id, couple_id, user_id, idea_id, liked) values (?, ?, ?, 4, 1)', [uuid(), coupleId, a]);
  await ana.drained();

  const start = Date.now();
  await answer(bruno, b, coupleId, 'Resposta do Bruno');
  await bruno.db.execute('insert into idea_swipes (id, couple_id, user_id, idea_id, liked) values (?, ?, ?, 4, 1)', [uuid(), coupleId, b]);
  for (const d of [ana, bruno]) {
    await waitFor(
      async () =>
        (await d.db.getOptional(
          `select id from daily_questions where answer_1 = 'Resposta da Ana' and answer_2 = 'Resposta do Bruno'`,
        )) !== null,
      5000,
      'as duas respostas',
    );
    await waitFor(async () => (await d.db.getOptional('select id from plans where idea_id = 4 and matched_at is not null')) !== null, 5000, 'o match');
  }
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 5000, `levou ${elapsed} ms`);
});

test('catálogos chegam a todos, inclusive a quem está sozinho', async () => {
  const { c } = await soloPerson();
  const carla = await open(c);
  await waitFor(async () => (await count(carla, 'questions')) === 372 && (await count(carla, 'idea_cards')) === 100, 10_000, 'catálogos');
  const first = await carla.db.get<{ id: string; theme: string; texts: string }>("select id, theme, texts from questions where id = '1'");
  assert.equal(first.theme, 'memories');
  assert.match(JSON.parse(first.texts)['pt-BR'], /\?$/);
});

test('resposta offline sobe uma vez', async () => {
  const { a, b, coupleId } = await newCouple();
  const ana = await open(a);
  await open(b);
  await ana.db.disconnect();
  await answer(ana, a, coupleId, 'Escrita sem internet');
  const { rows: before } = await sql.query('select count(*)::int as n from public.question_answers where user_id = $1', [a]);
  assert.equal(before[0].n, 0);
  await ana.connect();
  await ana.drained();
  await ana.db.disconnect();
  await ana.connect();
  await ana.drained();
  const { rows } = await sql.query('select count(*)::int as n from public.question_answers where user_id = $1', [a]);
  assert.equal(rows[0].n, 1);
});
