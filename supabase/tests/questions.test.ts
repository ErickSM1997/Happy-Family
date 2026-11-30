import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Client } from 'pg';

import { admin, beginAs, connect, first, insertRow, outsider, pairedCouple, query, soloCouple } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Answer = { id: string; user_id: string; day: string; question_id: number; text: string };
type Daily = {
  day: string;
  question_id: number;
  answered_1_at: string | null;
  answered_2_at: string | null;
  answer_1: string | null;
  answer_2: string | null;
  revealed_at: string | null;
};

const fixture = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'daily-question.json'), 'utf8')) as {
  cases: { name: string; firstDay: string; day: string; count: number; expected: number }[];
};

/** Dia (no fuso do casal) a `offset` dias de hoje, e a pergunta que cai nele. */
async function dayOf(coupleId: string, offset = 0): Promise<{ day: string; questionId: number }> {
  const row = first(
    await admin<{ day: string; question_id: number }>(
      db,
      `select (app.couple_today($1) + $2::int) as day, app.question_for_day($1, app.couple_today($1) + $2::int) as question_id`,
      [coupleId, offset],
    ),
  );
  return { day: row.day, questionId: row.question_id };
}

async function answer(userId: string, coupleId: string, text: string, offset = 0): Promise<Answer> {
  const { day, questionId } = await dayOf(coupleId, offset);
  return insertRow<Answer>(db, userId, 'question_answers', { couple_id: coupleId, day, question_id: questionId, text });
}

async function dailyAs(userId: string, coupleId: string): Promise<Daily[]> {
  return query<Daily>(db, userId, 'select * from public.daily_questions where couple_id = $1 order by day', [coupleId]);
}

test('a pergunta do dia segue o arquivo de casos', async () => {
  for (const c of fixture.cases) {
    const row = first(
      await admin<{ n: number }>(db, 'select app.question_index($1::date, $2::date, $3) as n', [c.firstDay, c.day, c.count]),
    );
    expect({ name: c.name, n: row.n }).toEqual({ name: c.name, n: c.expected });
  }
});

test('o par não lê minha resposta; ninguém de fora lê nada', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { c } = await outsider(db);
  await answer(a, coupleId, 'Lembro do seu sorriso na fila do cinema.');

  expect(await query(db, a, 'select text from public.question_answers')).toEqual([
    { text: 'Lembro do seu sorriso na fila do cinema.' },
  ]);
  expect(await query(db, b, 'select * from public.question_answers')).toEqual([]);
  expect(await query(db, c, 'select * from public.question_answers')).toEqual([]);
  expect(await query(db, c, 'select * from public.daily_questions')).toEqual([]);
});

test('antes das duas respostas o par só sabe que respondi', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await answer(a, coupleId, 'Foi a sua risada.');
  const [row] = await dailyAs(b, coupleId);
  expect(row?.answered_1_at).not.toBeNull();
  expect(row).toMatchObject({ answered_2_at: null, answer_1: null, answer_2: null, revealed_at: null });
});

test('com as duas, os dois veem as duas respostas', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await answer(a, coupleId, 'Foi a sua risada.');
  await answer(b, coupleId, 'Foi o seu jeito de ouvir.');
  for (const who of [a, b]) {
    const [row] = await dailyAs(who, coupleId);
    expect(row).toMatchObject({ answer_1: 'Foi a sua risada.', answer_2: 'Foi o seu jeito de ouvir.' });
    expect(row?.revealed_at).not.toBeNull();
  }
});

test('editar antes não vaza; depois o par vê', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const mine = await answer(a, coupleId, 'Primeira versão.');
  await query(db, a, 'update public.question_answers set text = $1 where id = $2', ['Segunda versão.', mine.id]);
  const [before] = await dailyAs(b, coupleId);
  expect(before).toMatchObject({ answer_1: null, answer_2: null, revealed_at: null });

  await answer(b, coupleId, 'A do Bruno.');
  expect((await dailyAs(b, coupleId))[0]).toMatchObject({ answer_1: 'Segunda versão.', answer_2: 'A do Bruno.' });

  await query(db, a, 'update public.question_answers set text = $1 where id = $2', ['Terceira versão.', mine.id]);
  expect((await dailyAs(b, coupleId))[0]).toMatchObject({ answer_1: 'Terceira versão.', answer_2: 'A do Bruno.' });
});

test('não dá para responder pelo outro, em outro casal, outra pergunta ou sem o par', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const other = await outsider(db);
  const { day, questionId } = await dayOf(coupleId);

  // Pelo outro: o servidor grava como quem está logado.
  const row = await insertRow<Answer>(db, a, 'question_answers', {
    couple_id: coupleId,
    user_id: b,
    day,
    question_id: questionId,
    text: 'Tentando responder pelo Bruno.',
  });
  expect(row.user_id).toBe(a);

  await expect(
    insertRow(db, b, 'question_answers', { couple_id: other.coupleId, day, question_id: questionId, text: 'Oi' }),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(
    insertRow(db, b, 'question_answers', {
      couple_id: coupleId,
      day,
      question_id: (questionId % 372) + 1,
      text: 'Outra pergunta',
    }),
  ).rejects.toThrow('question_mismatch');

  const solo = await soloCouple(db);
  const soloDay = await dayOf(solo.coupleId);
  await expect(
    insertRow(db, solo.s, 'question_answers', {
      couple_id: solo.coupleId,
      day: soloDay.day,
      question_id: soloDay.questionId,
      text: 'Sozinha por enquanto',
    }),
  ).rejects.toThrow('question_needs_partner');
});

test('resposta de ontem ainda entra; anteontem e amanhã não', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const yesterday = await answer(a, coupleId, 'Escrita às 23h58, enviada depois da meia-noite.', -1);
  expect(yesterday.day).toBe((await dayOf(coupleId, -1)).day);
  await expect(answer(a, coupleId, 'Tarde demais.', -2)).rejects.toThrow('question_day_closed');
  await expect(answer(a, coupleId, 'Cedo demais.', 1)).rejects.toThrow('question_day_closed');
});

test('respostas simultâneas revelam uma vez', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { day, questionId } = await dayOf(coupleId);
  const insert = 'insert into public.question_answers (couple_id, day, question_id, text) values ($1, $2, $3, $4)';
  const ana = await beginAs(a);
  const bruno = await beginAs(b);
  try {
    await ana.query(insert, [coupleId, day, questionId, 'Ana ao mesmo tempo']);
    const pending = bruno.query(insert, [coupleId, day, questionId, 'Bruno ao mesmo tempo']);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await ana.query('commit');
    await pending;
    await bruno.query('commit');
  } finally {
    await ana.end();
    await bruno.end();
  }
  const rows = await dailyAs(a, coupleId);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ answer_1: 'Ana ao mesmo tempo', answer_2: 'Bruno ao mesmo tempo' });
  expect(rows[0]?.revealed_at).not.toBeNull();
});

test('o app não escreve em daily_questions nem apaga respostas', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const mine = await answer(a, coupleId, 'Minha resposta.');
  const { day, questionId } = await dayOf(coupleId, -1);
  await expect(
    insertRow(db, a, 'daily_questions', { couple_id: coupleId, day, question_id: questionId, answer_2: 'inventada' }),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(
    query(db, a, `update public.daily_questions set answer_2 = 'inventada' where couple_id = $1`, [coupleId]),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(query(db, a, 'delete from public.question_answers where id = $1', [mine.id])).rejects.toMatchObject({
    code: '42501',
  });
});
