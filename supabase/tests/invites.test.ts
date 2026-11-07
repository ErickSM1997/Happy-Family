import type { Client } from 'pg';

import type { AcceptResult, InviteResult } from './helpers';
import { admin, connect, first, newUser, pairedCouple, rpc, soloSpace } from './helpers';

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

let db: Client;
let db2: Client;
beforeAll(async () => {
  db = await connect();
  db2 = await connect();
});
afterAll(async () => {
  await db.end();
  await db2.end();
});

async function anaWithInvite() {
  const ana = await newUser(db, { name: 'Ana' });
  const coupleId = await soloSpace(db, ana);
  const invite = await rpc<InviteResult>(db, ana, 'create_invite');
  return { ana, coupleId, invite };
}

const accept = (client: Client, userId: string, code: string) =>
  rpc<AcceptResult>(client, userId, 'accept_invite', { p_code: code });

test('create_invite returns 6-char code from alphabet expiring in 7 days', async () => {
  const { invite } = await anaWithInvite();
  expect(invite.code).toMatch(new RegExp(`^[${ALPHABET}]{6}$`));
  const days = (new Date(invite.expires_at).getTime() - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(6.99);
  expect(days).toBeLessThanOrEqual(7);
});

test('new invite revokes previous one', async () => {
  const { ana, invite: first } = await anaWithInvite();
  const second = await rpc<InviteResult>(db, ana, 'create_invite');
  expect(second.code).not.toBe(first.code);
  const bruno = await newUser(db, { name: 'Bruno' });
  await expect(accept(db, bruno, first.code)).resolves.toEqual({ ok: false, error: 'invite_revoked' });
  await expect(accept(db, bruno, second.code)).resolves.toMatchObject({ ok: true });
});

test('create_invite fails when couple is full (couple_full)', async () => {
  const { a } = await pairedCouple(db);
  await expect(rpc(db, a, 'create_invite')).rejects.toThrow('couple_full');
});

test('accept_invite joins as slot 2 and marks invite used', async () => {
  const { ana, coupleId, invite } = await anaWithInvite();
  const bruno = await newUser(db, { name: 'Bruno' });
  const result = await accept(db, bruno, invite.code);
  expect(result).toEqual({ ok: true, couple_id: coupleId, partner_name: 'Ana' });
  const members = await admin(db, 'select user_id, slot from public.couple_members where couple_id = $1 and left_at is null order by slot', [
    coupleId,
  ]);
  expect(members).toEqual([
    { user_id: ana, slot: 1 },
    { user_id: bruno, slot: 2 },
  ]);
  const [row] = await admin(db, 'select used_by, used_at is not null as used from public.invites where code = $1', [invite.code]);
  expect(row).toEqual({ used_by: bruno, used: true });
});

test('accept_invite accepts lowercase code with spaces', async () => {
  const { coupleId, invite } = await anaWithInvite();
  const bruno = await newUser(db);
  const messy = ` ${invite.code.slice(0, 3).toLowerCase()} - ${invite.code.slice(3).toLowerCase()}\n`;
  await expect(accept(db, bruno, messy)).resolves.toMatchObject({ ok: true, couple_id: coupleId });
});

test('accept_invite moves joiner out of solo space and archives it', async () => {
  const { coupleId, invite } = await anaWithInvite();
  const bruno = await newUser(db, { name: 'Bruno' });
  const brunoSpace = await soloSpace(db, bruno, '2018-05-05');
  const brunoInvite = await rpc<InviteResult>(db, bruno, 'create_invite');

  await expect(accept(db, bruno, invite.code)).resolves.toMatchObject({ ok: true, couple_id: coupleId });

  const [old] = await admin(db, 'select archived_at is not null as archived from public.couples where id = $1', [brunoSpace]);
  expect(old).toEqual({ archived: true });
  const [oldMember] = await admin(
    db,
    'select left_at is not null as left from public.couple_members where couple_id = $1 and user_id = $2',
    [brunoSpace, bruno],
  );
  expect(oldMember).toEqual({ left: true });
  const [oldInvite] = await admin(db, 'select revoked_at is not null as revoked from public.invites where code = $1', [
    brunoInvite.code,
  ]);
  expect(oldInvite).toEqual({ revoked: true });
  const [current] = await admin(db, 'select couple_id, slot from public.couple_members where user_id = $1 and left_at is null', [
    bruno,
  ]);
  expect(current).toEqual({ couple_id: coupleId, slot: 2 });
});

test('expired/used/revoked/own codes fail with their error', async () => {
  const { ana, invite } = await anaWithInvite();
  await expect(accept(db, ana, invite.code)).resolves.toEqual({ ok: false, error: 'own_invite' });

  const bruno = await newUser(db);
  await expect(accept(db, bruno, 'ZZZZZZ')).resolves.toEqual({ ok: false, error: 'invite_not_found' });

  await admin(db, "update public.invites set expires_at = now() - interval '1 minute' where code = $1", [invite.code]);
  await expect(accept(db, bruno, invite.code)).resolves.toEqual({ ok: false, error: 'invite_expired' });

  const fresh = await rpc<InviteResult>(db, ana, 'create_invite');
  const newer = await rpc<InviteResult>(db, ana, 'create_invite');
  await expect(accept(db, bruno, fresh.code)).resolves.toEqual({ ok: false, error: 'invite_revoked' });

  await expect(accept(db, bruno, newer.code)).resolves.toMatchObject({ ok: true });
  const carla = await newUser(db);
  await expect(accept(db, carla, newer.code)).resolves.toEqual({ ok: false, error: 'invite_used' });
});

test('third person gets couple_full', async () => {
  const { a, coupleId } = await pairedCouple(db);
  // Convite ativo esquecido num casal já completo (cenário defensivo).
  await admin(
    db,
    "insert into public.invites (couple_id, created_by, code, expires_at) values ($1, $2, app.generate_invite_code(), now() + interval '1 day')",
    [coupleId, a],
  );
  const { code } = first(await admin<{ code: string }>(
    db,
    'select code from public.invites where couple_id = $1 and used_at is null and revoked_at is null',
    [coupleId],
  ));
  const carla = await newUser(db);
  await expect(accept(db, carla, code)).resolves.toEqual({ ok: false, error: 'couple_full' });
});

test('paired person gets already_paired', async () => {
  const { b } = await pairedCouple(db);
  const { invite } = await anaWithInvite();
  await expect(accept(db, b, invite.code)).resolves.toEqual({ ok: false, error: 'already_paired' });
});

test('11th failed attempt within an hour gets too_many_attempts', async () => {
  const { invite } = await anaWithInvite();
  const guesser = await newUser(db);
  for (let i = 0; i < 10; i++) {
    await expect(accept(db, guesser, `ZZZZ${ALPHABET[i]}${ALPHABET[i]}`)).resolves.toEqual({
      ok: false,
      error: 'invite_not_found',
    });
  }
  await expect(accept(db, guesser, invite.code)).resolves.toEqual({ ok: false, error: 'too_many_attempts' });
});

test('two simultaneous accepts: exactly one succeeds', async () => {
  const { invite } = await anaWithInvite();
  const bruno = await newUser(db);
  const carla = await newUser(db);
  const results = await Promise.all([accept(db, bruno, invite.code), accept(db2, carla, invite.code)]);
  const winners = results.filter((r) => r.ok);
  const losers = results.filter((r) => !r.ok);
  expect(winners).toHaveLength(1);
  expect(losers).toEqual([{ ok: false, error: 'invite_used' }]);
});

test('accept_invite requires consent (consent_required)', async () => {
  const { invite } = await anaWithInvite();
  const bruno = await newUser(db, { consent: false });
  await expect(accept(db, bruno, invite.code)).resolves.toEqual({ ok: false, error: 'consent_required' });
});
