import type { Client } from 'pg';

import cases from './fixtures/recurrence.json';
import { admin, connect } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Case = (typeof cases)[number];

test.each(cases.map((c: Case) => [c.name, c] as const))('app.occurrence_dates: %s', async (_name, c) => {
  const rows = await admin<{ d: string }>(
    db,
    'select d::text as d from app.occurrence_dates($1::date, $2, $3, $4, $5::date, $6::date, $7::date) as d order by d',
    [c.start, c.repeat, c.interval, c.weekdays, c.until, c.from, c.to],
  );
  expect(rows.map((r) => r.d)).toEqual(c.expected);
});
