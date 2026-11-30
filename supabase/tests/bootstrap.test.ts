import type { Client } from 'pg';

import type { InviteResult } from './helpers';
import { admin, connect, first, newUser, pairedCouple, query, rpc, soloSpace } from './helpers';

type Bootstrap = {
  user_id: string;
  profile: { id: string; name: string | null; locale: string; timezone: string };
  consent: { needed: boolean };
  couple: { id: string; started_on: string; timezone: string; my_slot: number; premium: boolean } | null;
  partner: { id: string; name: string | null; slot: number; timezone: string } | null;
  invite: { code: string; expires_at: string } | null;
};

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

test('bootstrap returns partner null when solo and partner data when paired', async () => {
  const ana = await newUser(db, { name: 'Ana' });
  const empty = await rpc<Bootstrap>(db, ana, 'get_bootstrap');
  expect(empty).toMatchObject({ user_id: ana, profile: { id: ana, name: 'Ana' }, couple: null, partner: null, invite: null });

  const coupleId = await soloSpace(db, ana, '2016-02-29');
  const invite = await rpc<InviteResult>(db, ana, 'create_invite');
  const solo = await rpc<Bootstrap>(db, ana, 'get_bootstrap');
  const { today } = first(await admin<{ today: string }>(db, `select app.local_today('America/Sao_Paulo') as today`));
  expect(solo.couple).toEqual({
    id: coupleId,
    started_on: '2016-02-29',
    timezone: 'America/Sao_Paulo',
    my_slot: 1,
    premium: false,
    distance_mode: false,
    created_on: today,
  });
  expect(solo.partner).toBeNull();
  expect(solo.invite?.code).toBe(invite.code);

  const bruno = await newUser(db, { name: 'Bruno' });
  await rpc(db, bruno, 'accept_invite', { p_code: invite.code });
  const paired = await rpc<Bootstrap>(db, ana, 'get_bootstrap');
  expect(paired.partner).toMatchObject({ id: bruno, name: 'Bruno', slot: 2 });
  expect(paired.invite).toBeNull();
  const fromBruno = await rpc<Bootstrap>(db, bruno, 'get_bootstrap');
  expect(fromBruno.couple).toMatchObject({ id: coupleId, my_slot: 2 });
  expect(fromBruno.partner).toMatchObject({ id: ana, name: 'Ana', slot: 1 });
});

test('stranger cannot select couples, members or invites of another couple', async () => {
  const { coupleId } = await pairedCouple(db);
  const stranger = await newUser(db);
  await soloSpace(db, stranger);
  await rpc(db, stranger, 'create_invite');
  expect(await query(db, stranger, 'select id from public.couples where id = $1', [coupleId])).toHaveLength(0);
  expect(await query(db, stranger, 'select id from public.couple_members where couple_id = $1', [coupleId])).toHaveLength(0);
  expect(await query(db, stranger, 'select id from public.invites where couple_id = $1', [coupleId])).toHaveLength(0);
  await expect(query(db, stranger, 'select id from public.invite_attempts')).rejects.toThrow(/permission denied/);
});

test('member cannot update premium_until', async () => {
  const { a, coupleId } = await pairedCouple(db);
  await expect(
    query(db, a, "update public.couples set premium_until = now() + interval '1 year' where id = $1", [coupleId]),
  ).rejects.toThrow(/permission denied/);
});

test('member cannot insert into couple_members', async () => {
  const { a } = await newUserWithSpace();
  const other = await newUser(db);
  const { couple_id } = first(await admin<{ couple_id: string }>(
    db,
    'select couple_id from public.couple_members where user_id = $1 and left_at is null',
    [a],
  ));
  await expect(
    query(db, a, 'insert into public.couple_members (couple_id, user_id, slot) values ($1, $2, 2)', [couple_id, other]),
  ).rejects.toThrow(/permission denied/);
  await expect(
    query(db, a, "insert into public.invites (couple_id, created_by, code, expires_at) values ($1, auth.uid(), 'ABCDEF', now())", [couple_id]),
  ).rejects.toThrow(/permission denied/);
});

test('anonymous visitors see nothing and cannot call the rpcs', async () => {
  await pairedCouple(db);
  await db.query('begin');
  try {
    await db.query('set local role anon');
    await expect(db.query('select id from public.profiles')).rejects.toThrow(/permission denied/);
  } finally {
    await db.query('rollback');
  }
  await db.query('begin');
  try {
    await db.query('set local role anon');
    await expect(db.query('select public.get_bootstrap()')).rejects.toThrow(/permission denied/);
  } finally {
    await db.query('rollback');
  }
});

test('photo folder rule: I and my partner can see, a stranger cannot', async () => {
  const { a, b } = await pairedCouple(db);
  const stranger = await newUser(db);
  const can = async (viewer: string, folder: string) =>
    first(await query<{ ok: boolean }>(db, viewer, 'select app.is_me_or_partner_folder($1) as ok', [folder])).ok;
  expect(await can(a, a)).toBe(true);
  expect(await can(a, b)).toBe(true);
  expect(await can(stranger, a)).toBe(false);
  expect(await can(a, 'qualquer-coisa')).toBe(false);
});

async function newUserWithSpace() {
  const a = await newUser(db, { name: 'Ana' });
  await soloSpace(db, a);
  return { a };
}
