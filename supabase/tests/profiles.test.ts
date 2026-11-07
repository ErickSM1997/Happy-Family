import type { Client } from 'pg';

import { createUser, uniqueEmail } from '../../tests/support/stack';
import { admin, connect, newUser, pairedCouple, query } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

test('profile is created on signup with locale', async () => {
  const id = await createUser(uniqueEmail(), { locale: 'es', timezone: 'America/Bogota' });
  const [profile] = await admin(db, 'select locale, timezone, name from public.profiles where id = $1', [id]);
  expect(profile).toEqual({ locale: 'es', timezone: 'America/Bogota', name: null });
});

test('user reads and updates own profile', async () => {
  const id = await newUser(db);
  await query(db, id, 'update public.profiles set name = $1, pronoun = $2, birthday = $3 where id = auth.uid()', [
    '  Ana Lúcia  ',
    'she',
    '1994-02-28',
  ]);
  const [profile] = await query(db, id, 'select name, pronoun, birthday from public.profiles where id = auth.uid()');
  expect(profile).toEqual({ name: 'Ana Lúcia', pronoun: 'she', birthday: '1994-02-28' });
});

test('stranger cannot read profile', async () => {
  const ana = await newUser(db, { name: 'Ana' });
  const stranger = await newUser(db, { name: 'Estranho' });
  const rows = await query(db, stranger, 'select id from public.profiles where id = $1', [ana]);
  expect(rows).toHaveLength(0);
  const updated = await query(db, stranger, "update public.profiles set name = 'X' where id = $1 returning id", [ana]);
  expect(updated).toHaveLength(0);
});

test('partner reads profile after pairing', async () => {
  const { a, b } = await pairedCouple(db);
  const rows = await query<{ name: string }>(db, b, 'select name from public.profiles where id = $1', [a]);
  expect(rows).toEqual([{ name: 'Ana' }]);
  const updated = await query(db, b, "update public.profiles set name = 'X' where id = $1 returning id", [a]);
  expect(updated).toHaveLength(0);
});

test('profile rejects invalid name, pronoun and photo outside own folder', async () => {
  const id = await newUser(db);
  await expect(
    query(db, id, 'update public.profiles set name = $1 where id = auth.uid()', ['x'.repeat(41)]),
  ).rejects.toThrow();
  await expect(
    query(db, id, "update public.profiles set pronoun = 'qualquer' where id = auth.uid()"),
  ).rejects.toThrow();
  await expect(
    query(db, id, "update public.profiles set photo_path = 'outra-pessoa/foto.jpg' where id = auth.uid()"),
  ).rejects.toThrow();
});
