import cases from '../../../supabase/tests/fixtures/recurrence.json';

import { occurrenceDates, type RepeatKind, shiftWeekdays } from './recurrence';

type Case = (typeof cases)[number];

test.each(cases.map((c: Case) => [c.name, c] as const))('%s', (_name, c) => {
  const rule = { repeat: c.repeat as RepeatKind, interval: c.interval, weekdays: c.weekdays, until: c.until };
  expect(occurrenceDates(rule, c.start, c.from, c.to)).toEqual(c.expected);
});

test('girar os dias da semana marcados (o sábado vira domingo e vice-versa)', () => {
  const SUN = 1 << 0;
  const TUE = 1 << 2;
  const SAT = 1 << 6;
  expect(shiftWeekdays(TUE | SAT, 1)).toBe((1 << 3) | SUN);
  expect(shiftWeekdays(SUN | TUE, -1)).toBe(SAT | (1 << 1));
  expect(shiftWeekdays(TUE, 7)).toBe(TUE);
  expect(shiftWeekdays(0, 1)).toBe(0);
});
