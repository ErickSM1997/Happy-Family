import type { Client } from 'pg';

import { admin, beginAs, connect, first, insertRow, outsider, pairedCouple, query, rpc, soloCouple } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Poll = {
  id: string;
  question: string;
  voted_1_at: string | null;
  voted_2_at: string | null;
  vote_1_option: string | null;
  vote_2_option: string | null;
  closed_at: string | null;
  drawn_option_id: string | null;
  drawn_at: string | null;
};
type Option = { id: string; label: string };
type Vote = { id: string; option_id: string; user_id: string };

/** Ana cria "Pizza ou hambúrguer?" com as opções pedidas. */
async function newPoll(userId: string, coupleId: string, labels = ['Pizza', 'Hambúrguer']) {
  const poll = await insertRow<Poll>(db, userId, 'polls', { couple_id: coupleId, question: 'Pizza ou hambúrguer?' });
  const options: Option[] = [];
  for (const [position, label] of labels.entries()) {
    options.push(await insertRow<Option>(db, userId, 'poll_options', { poll_id: poll.id, couple_id: coupleId, label, position }));
  }
  return { poll, options };
}

function vote(userId: string, coupleId: string, pollId: string, optionId: string) {
  return insertRow<Vote>(db, userId, 'poll_votes', { poll_id: pollId, couple_id: coupleId, option_id: optionId });
}

async function pollAs(userId: string, pollId: string): Promise<Poll | undefined> {
  return (await query<Poll>(db, userId, 'select * from public.polls where id = $1', [pollId]))[0];
}

test('o par não vê meu voto nem pela API', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  await vote(a, coupleId, poll.id, options[0]!.id);
  expect(await query(db, a, 'select option_id from public.poll_votes')).toEqual([{ option_id: options[0]!.id }]);
  expect(await query(db, b, 'select * from public.poll_votes')).toEqual([]);
  const seen = await pollAs(b, poll.id);
  expect(seen?.voted_1_at).not.toBeNull();
  expect(seen).toMatchObject({ vote_1_option: null, vote_2_option: null, closed_at: null });
});

test('o resultado só aparece com os dois votos', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  await vote(b, coupleId, poll.id, options[1]!.id);
  expect(await pollAs(a, poll.id)).toMatchObject({ vote_2_option: null, closed_at: null });
  await vote(a, coupleId, poll.id, options[0]!.id);
  for (const who of [a, b]) {
    const seen = await pollAs(who, poll.id);
    expect(seen).toMatchObject({ vote_1_option: options[0]!.id, vote_2_option: options[1]!.id });
    expect(seen?.closed_at).not.toBeNull();
  }
});

test('trocar o voto antes de fechar; depois não', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  const mine = await vote(a, coupleId, poll.id, options[0]!.id);
  await query(db, a, 'update public.poll_votes set option_id = $1 where id = $2', [options[1]!.id, mine.id]);
  await vote(b, coupleId, poll.id, options[1]!.id);
  expect(await pollAs(a, poll.id)).toMatchObject({ vote_1_option: options[1]!.id, vote_2_option: options[1]!.id });
  await expect(
    query(db, a, 'update public.poll_votes set option_id = $1 where id = $2', [options[0]!.id, mine.id]),
  ).rejects.toThrow('poll_closed');
});

test('2 a 4 opções e nada muda depois do primeiro voto', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const short = await newPoll(a, coupleId, ['Só uma']);
  await expect(vote(a, coupleId, short.poll.id, short.options[0]!.id)).rejects.toThrow('poll_needs_options');

  const { poll, options } = await newPoll(a, coupleId, ['Praia', 'Serra', 'Cidade', 'Campo']);
  await expect(
    insertRow(db, a, 'poll_options', { poll_id: poll.id, couple_id: coupleId, label: 'Deserto', position: 3 }),
  ).rejects.toThrow('poll_too_many_options');

  const other = await newPoll(a, coupleId, ['Sim', 'Não']);
  await vote(a, coupleId, other.poll.id, other.options[0]!.id);
  await expect(
    insertRow(db, a, 'poll_options', { poll_id: other.poll.id, couple_id: coupleId, label: 'Talvez', position: 2 }),
  ).rejects.toThrow('poll_locked');
  await expect(query(db, a, 'update public.poll_options set label = $1 where id = $2', ['Nunca', options[0]!.id])).rejects.toMatchObject({
    code: '42501',
  });
});

test('votos simultâneos fecham uma vez', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  const insert = 'insert into public.poll_votes (poll_id, couple_id, option_id) values ($1, $2, $3)';
  const ana = await beginAs(a);
  const bruno = await beginAs(b);
  try {
    await ana.query(insert, [poll.id, coupleId, options[0]!.id]);
    const pending = bruno.query(insert, [poll.id, coupleId, options[1]!.id]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await ana.query('commit');
    await pending;
    await bruno.query('commit');
  } finally {
    await ana.end();
    await bruno.end();
  }
  const seen = await pollAs(a, poll.id);
  expect(seen).toMatchObject({ vote_1_option: options[0]!.id, vote_2_option: options[1]!.id });
  expect(seen?.closed_at).not.toBeNull();
});

test('sortear só com empate, e o resultado é um dos dois votos', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const same = await newPoll(a, coupleId);
  await vote(a, coupleId, same.poll.id, same.options[0]!.id);
  await vote(b, coupleId, same.poll.id, same.options[0]!.id);
  await expect(rpc(db, a, 'draw_poll', { p_poll: same.poll.id })).rejects.toThrow('poll_no_tie');

  const open = await newPoll(a, coupleId, ['Praia', 'Serra', 'Cidade']);
  await vote(a, coupleId, open.poll.id, open.options[0]!.id);
  await expect(rpc(db, a, 'draw_poll', { p_poll: open.poll.id })).rejects.toThrow('poll_open');

  await vote(b, coupleId, open.poll.id, open.options[2]!.id);
  const drawn = await rpc<string>(db, b, 'draw_poll', { p_poll: open.poll.id });
  expect([open.options[0]!.id, open.options[2]!.id]).toContain(drawn);
  expect(await rpc<string>(db, a, 'draw_poll', { p_poll: open.poll.id })).toBe(drawn);
  const seen = await pollAs(a, open.poll.id);
  expect(seen?.drawn_option_id).toBe(drawn);
  expect(seen?.drawn_at).not.toBeNull();
});

test('sorteio simultâneo dá o mesmo resultado', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  await vote(a, coupleId, poll.id, options[0]!.id);
  await vote(b, coupleId, poll.id, options[1]!.id);
  const ana = await beginAs(a);
  const bruno = await beginAs(b);
  try {
    const first1 = (await ana.query('select public.draw_poll($1) as id', [poll.id])).rows[0].id as string;
    const pending = bruno.query('select public.draw_poll($1) as id', [poll.id]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await ana.query('commit');
    const second = (await pending).rows[0].id as string;
    await bruno.query('commit');
    expect(second).toBe(first1);
  } finally {
    await ana.end();
    await bruno.end();
  }
});

test('quem é de fora não vê, não vota nem sorteia; sozinho não dá para votar', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { poll, options } = await newPoll(a, coupleId);
  await vote(a, coupleId, poll.id, options[0]!.id);
  await vote(b, coupleId, poll.id, options[1]!.id);
  const { c, coupleId: otherCouple } = await outsider(db);
  expect(await query(db, c, 'select * from public.polls')).toEqual([]);
  expect(await query(db, c, 'select * from public.poll_options')).toEqual([]);
  await expect(vote(c, otherCouple, poll.id, options[0]!.id)).rejects.toThrow();
  await expect(rpc(db, c, 'draw_poll', { p_poll: poll.id })).rejects.toThrow('poll_not_found');

  const solo = await soloCouple(db);
  await expect(
    insertRow(db, solo.s, 'polls', { couple_id: solo.coupleId, question: 'Sozinha decide?' }),
  ).rejects.toThrow('polls_need_partner');
  const { n } = first(await admin<{ n: number }>(db, 'select count(*)::int as n from public.poll_votes where poll_id = $1', [poll.id]));
  expect(n).toBe(2);
});
