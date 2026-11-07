import type { Client } from 'pg';

import { admin, connect, currentVersions, newUser, query, rpc } from './helpers';

type Bootstrap = { consent: { needed: boolean; terms_version: string; privacy_version: string } };

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

test('consent requires age_confirmed and current versions', async () => {
  const ana = await newUser(db, { consent: false });
  const v = await currentVersions(db);

  await expect(
    rpc(db, ana, 'accept_consent', { p_terms_version: v.terms, p_privacy_version: v.privacy, p_age_confirmed: false }),
  ).rejects.toThrow('consent_required');
  await expect(
    rpc(db, ana, 'accept_consent', { p_terms_version: 'velha', p_privacy_version: v.privacy, p_age_confirmed: true }),
  ).rejects.toThrow('consent_required');

  await rpc(db, ana, 'accept_consent', { p_terms_version: v.terms, p_privacy_version: v.privacy, p_age_confirmed: true });
  const rows = await query(db, ana, 'select terms_version, privacy_version, age_confirmed, accepted_at is not null as dated from public.consents');
  expect(rows).toEqual([{ terms_version: v.terms, privacy_version: v.privacy, age_confirmed: true, dated: true }]);
});

test('bootstrap flags consent again after version bump', async () => {
  const ana = await newUser(db);
  const before = await rpc<Bootstrap>(db, ana, 'get_bootstrap');
  expect(before.consent.needed).toBe(false);

  const v = await currentVersions(db);
  try {
    await admin(db, "update public.app_config set terms_version = terms_version || '-nova'");
    const after = await rpc<Bootstrap>(db, ana, 'get_bootstrap');
    expect(after.consent).toEqual({ needed: true, terms_version: `${v.terms}-nova`, privacy_version: v.privacy });
  } finally {
    await admin(db, 'update public.app_config set terms_version = $1', [v.terms]);
  }
});

test('people cannot read or write each other consents', async () => {
  const ana = await newUser(db);
  const stranger = await newUser(db);
  const rows = await query(db, stranger, 'select id from public.consents where user_id = $1', [ana]);
  expect(rows).toHaveLength(0);
  await expect(
    query(db, stranger, "insert into public.consents (user_id, terms_version, privacy_version, age_confirmed) values ($1, 'x', 'y', true)", [
      ana,
    ]),
  ).rejects.toThrow(/permission denied/);
});
