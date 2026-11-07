import type { Client } from 'pg';

import { admin, connect, first, newUser, pairedCouple, query, soloSpace } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

test('create_space makes solo space with slot 1', async () => {
  const ana = await newUser(db, { name: 'Ana' });
  const coupleId = await soloSpace(db, ana, '1975-03-01', 'America/Sao_Paulo');
  const [couple] = await admin(db, 'select started_on, timezone, created_by, archived_at from public.couples where id = $1', [
    coupleId,
  ]);
  expect(couple).toEqual({ started_on: '1975-03-01', timezone: 'America/Sao_Paulo', created_by: ana, archived_at: null });
  const members = await admin(db, 'select user_id, slot, left_at from public.couple_members where couple_id = $1', [coupleId]);
  expect(members).toEqual([{ user_id: ana, slot: 1, left_at: null }]);
});

test('create_space twice returns same space', async () => {
  const ana = await newUser(db);
  const firstId = await soloSpace(db, ana, '2020-01-01');
  const secondId = await soloSpace(db, ana, '2021-06-30');
  expect(secondId).toBe(firstId);
  const { count } = first(await admin<{ count: string }>(db, 'select count(*) from public.couple_members where user_id = $1', [ana]));
  expect(Number(count)).toBe(1);
});

test('create_space rejects future date (invalid_date)', async () => {
  const ana = await newUser(db);
  const { tomorrow } = first(await admin<{ tomorrow: string }>(
    db,
    "select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text as tomorrow",
  ));
  await expect(soloSpace(db, ana, tomorrow, 'America/Sao_Paulo')).rejects.toThrow('invalid_date');
  await expect(soloSpace(db, ana, '1899-12-31', 'America/Sao_Paulo')).rejects.toThrow('invalid_date');
});

test('create_space uses the couple time zone to decide what is in the future', async () => {
  // Kiritimati (UTC+14) está sempre um dia à frente de Pago Pago (UTC-11).
  const { today } = first(await admin<{ today: string }>(
    db,
    "select (now() at time zone 'Pacific/Kiritimati')::date::text as today",
  ));
  const early = await newUser(db);
  await expect(soloSpace(db, early, today, 'Pacific/Pago_Pago')).rejects.toThrow('invalid_date');
  const late = await newUser(db);
  await expect(soloSpace(db, late, today, 'Pacific/Kiritimati')).resolves.toEqual(expect.any(String));
});

test('create_space requires consent (consent_required)', async () => {
  const ana = await newUser(db, { consent: false });
  await expect(soloSpace(db, ana)).rejects.toThrow('consent_required');
});

test('member updates start date and time zone; future date is rejected', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await query(db, b, "update public.couples set started_on = '2019-02-28', timezone = 'Europe/Lisbon' where id = $1", [
    coupleId,
  ]);
  const [couple] = await query(db, a, 'select started_on, timezone from public.couples where id = $1', [coupleId]);
  expect(couple).toEqual({ started_on: '2019-02-28', timezone: 'Europe/Lisbon' });
  await expect(
    query(db, a, "update public.couples set started_on = current_date + 3 where id = $1", [coupleId]),
  ).rejects.toThrow('invalid_date');
});

test('rpcs require a signed-in person (not_authenticated)', async () => {
  await db.query('begin');
  try {
    await db.query('set local role authenticated');
    await expect(db.query("select public.create_space('2020-01-01', 'America/Sao_Paulo')")).rejects.toThrow(
      'not_authenticated',
    );
  } finally {
    await db.query('rollback');
  }
});
