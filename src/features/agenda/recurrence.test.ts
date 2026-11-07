import cases from '../../../supabase/tests/fixtures/recurrence.json';

import { occurrenceDates, type RepeatKind } from './recurrence';

type Case = (typeof cases)[number];

test.each(cases.map((c: Case) => [c.name, c] as const))('%s', (_name, c) => {
  const rule = { repeat: c.repeat as RepeatKind, interval: c.interval, weekdays: c.weekdays, until: c.until };
  expect(occurrenceDates(rule, c.start, c.from, c.to)).toEqual(c.expected);
});
