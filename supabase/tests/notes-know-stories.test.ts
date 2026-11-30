import { randomUUID } from 'node:crypto';

import type { Client } from 'pg';

import type { AcceptResult, InviteResult } from './helpers';
import { admin, connect, first, insertRow, newUser, outsider, pairedCouple, query, rpc, soloCouple, soloSpace } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Row = { id: string; created_by: string | null };

test('recado: o par lê, só o autor altera, precisa do par', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const note = await insertRow<Row>(db, a, 'notes', { couple_id: coupleId, text: 'Deixei café pronto pra você.' });
  expect(note.created_by).toBe(a);
  expect(await query(db, b, 'select text from public.notes')).toEqual([{ text: 'Deixei café pronto pra você.' }]);

  // O par não altera nem apaga o recado de quem escreveu.
  expect(await query(db, b, 'update public.notes set text = $1 where id = $2 returning id', ['Mudei', note.id])).toEqual([]);
  expect(await query(db, b, 'update public.notes set deleted_at = now() where id = $1 returning id', [note.id])).toEqual([]);
  expect(await query(db, a, 'update public.notes set deleted_at = now() where id = $1 returning id', [note.id])).toHaveLength(1);

  const { c } = await outsider(db);
  expect(await query(db, c, 'select * from public.notes')).toEqual([]);
  const solo = await soloCouple(db);
  await expect(insertRow(db, solo.s, 'notes', { couple_id: solo.coupleId, text: 'Para ninguém' })).rejects.toThrow(
    'notes_need_partner',
  );
});

test('o que saber: só a própria pessoa preenche; o par lê; de fora não', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await insertRow(db, a, 'know_cards', {
    id: a,
    couple_id: coupleId,
    user_id: a,
    shoe_size: '37',
    coffee_order: 'Cappuccino sem canela',
    food_restrictions: 'Não como camarão',
  });
  expect(await query(db, b, 'select shoe_size, coffee_order from public.know_cards')).toEqual([
    { shoe_size: '37', coffee_order: 'Cappuccino sem canela' },
  ]);
  expect(
    await query(db, b, 'update public.know_cards set shoe_size = $1 where id = $2 returning id', ['42', a]),
  ).toEqual([]);
  await expect(insertRow(db, b, 'know_cards', { id: a, couple_id: coupleId, user_id: a, flowers: 'Girassol' })).rejects.toThrow();
  await query(db, a, 'update public.know_cards set flowers = $1 where id = $2', ['Girassol', a]);
  expect(await query(db, b, 'select flowers from public.know_cards')).toEqual([{ flowers: 'Girassol' }]);

  const { c } = await outsider(db);
  expect(await query(db, c, 'select * from public.know_cards')).toEqual([]);
  // Sozinho também dá para preencher o próprio cartão.
  const solo = await soloCouple(db);
  await insertRow(db, solo.s, 'know_cards', { id: solo.s, couple_id: solo.coupleId, user_id: solo.s, ring_size: '14' });
});

test('história e fotos são do casal; no máximo 10 fotos por história', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const story = await insertRow<Row>(db, a, 'stories', {
    couple_id: coupleId,
    title: 'Primeira viagem',
    happened_on: '2019-07-14',
    body: 'Chovia, e a gente riu o tempo todo.',
    place: 'Paraty',
  });
  await query(db, b, 'update public.stories set title = $1 where id = $2', ['Nossa primeira viagem', story.id]);
  expect(await query(db, a, 'select title from public.stories')).toEqual([{ title: 'Nossa primeira viagem' }]);

  const photo = (n: number) => ({
    story_id: story.id,
    couple_id: coupleId,
    storage_path: `${coupleId}/${story.id}/${randomUUID()}.jpg`,
    width: 1600,
    height: 1200,
    position: n,
  });
  for (let n = 0; n < 10; n++) await insertRow(db, n % 2 ? a : b, 'story_photos', photo(n));
  await expect(insertRow(db, a, 'story_photos', photo(10))).rejects.toThrow('story_too_many_photos');
  await expect(
    insertRow(db, a, 'story_photos', { ...photo(0), storage_path: `${randomUUID()}/${story.id}/x.jpg` }),
  ).rejects.toThrow('photo_path_mismatch');

  const { c } = await outsider(db);
  expect(await query(db, c, 'select * from public.stories')).toEqual([]);
  expect(await query(db, c, 'select * from public.story_photos')).toEqual([]);
});

test('juntar os espaços leva cartão, histórias, fotos e ideias', async () => {
  const ana = await newUser(db, { name: 'Ana' });
  const coupleId = await soloSpace(db, ana);
  const invite = await rpc<InviteResult>(db, ana, 'create_invite');

  const bruno = await newUser(db, { name: 'Bruno' });
  const brunoSpace = await soloSpace(db, bruno);
  await insertRow(db, bruno, 'know_cards', { id: bruno, couple_id: brunoSpace, user_id: bruno, shoe_size: '42' });
  const story = await insertRow<Row>(db, bruno, 'stories', { couple_id: brunoSpace, title: 'Antes de você', happened_on: '2020-01-01' });
  const path = `${brunoSpace}/${story.id}/foto.jpg`;
  await insertRow(db, bruno, 'story_photos', { story_id: story.id, couple_id: brunoSpace, storage_path: path, position: 0 });
  await insertRow(db, bruno, 'couple_ideas', { couple_id: brunoSpace, title: 'Feira de vinil', place: 'out' });

  const result = await rpc<AcceptResult>(db, bruno, 'accept_invite', { p_code: invite.code });
  expect(result.ok).toBe(true);

  expect(await query(db, ana, 'select shoe_size from public.know_cards')).toEqual([{ shoe_size: '42' }]);
  expect(await query(db, ana, 'select title from public.stories')).toEqual([{ title: 'Antes de você' }]);
  expect(await query(db, ana, 'select storage_path from public.story_photos')).toEqual([{ storage_path: path }]);
  expect(await query(db, ana, 'select title from public.couple_ideas')).toEqual([{ title: 'Feira de vinil' }]);
  const { n } = first(await admin<{ n: number }>(db, 'select count(*)::int as n from public.stories where couple_id = $1', [coupleId]));
  expect(n).toBe(1);
});

test('foto: envio só na pasta do casal; o par lê; de fora não lê nem com o caminho', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const story = await insertRow<Row>(db, a, 'stories', { couple_id: coupleId, title: 'Praia', happened_on: '2024-01-02' });
  const path = `${coupleId}/${story.id}/${randomUUID()}.jpg`;
  const upload = (who: string, name: string) =>
    query(db, who, `insert into storage.objects (bucket_id, name, owner) values ('photos', $1, auth.uid())`, [name]);

  await upload(a, path);
  await expect(upload(a, `${randomUUID()}/${story.id}/intrusa.jpg`)).rejects.toMatchObject({ code: '42501' });

  const read = (who: string) => query(db, who, `select name from storage.objects where bucket_id = 'photos' and name = $1`, [path]);
  // Antes de a foto entrar na história, o par ainda não tem por que ler o arquivo.
  expect(await read(b)).toEqual([]);
  await insertRow(db, a, 'story_photos', { story_id: story.id, couple_id: coupleId, storage_path: path, position: 0 });
  expect(await read(b)).toEqual([{ name: path }]);
  expect(await read(a)).toEqual([{ name: path }]);

  const { c } = await outsider(db);
  expect(await read(c)).toEqual([]);
  expect(await query(db, c, `update storage.objects set name = name where name = $1 returning name`, [path])).toEqual([]);
  expect(await query(db, b, `delete from storage.objects where name = $1 returning name`, [path])).toEqual([]);
});
