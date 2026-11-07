import { dayNumberTogether, localDateIn } from './days';

test('dayNumberTogether same day = 1, next day = 2, 1975 start counts years, future = 0', () => {
  expect(dayNumberTogether('2026-11-07', '2026-11-07')).toBe(1);
  expect(dayNumberTogether('2026-11-06', '2026-11-07')).toBe(2);
  const expected = (Date.UTC(2026, 10, 7) - Date.UTC(1975, 2, 1)) / 86_400_000 + 1;
  expect(dayNumberTogether('1975-03-01', '2026-11-07')).toBe(expected);
  expect(dayNumberTogether('2026-11-08', '2026-11-07')).toBe(0);
});

test('leap-day start counts correctly across non-leap years', () => {
  expect(dayNumberTogether('2016-02-29', '2017-02-28')).toBe(366);
  expect(dayNumberTogether('2016-02-29', '2017-03-01')).toBe(367);
  expect(dayNumberTogether('2016-02-29', '2020-02-29')).toBe(1462);
});

test('localDateIn still works where Intl has no formatToParts', () => {
  const original = Intl.DateTimeFormat.prototype.formatToParts;
  // @ts-expect-error simula um motor JavaScript sem formatToParts
  Intl.DateTimeFormat.prototype.formatToParts = undefined;
  try {
    const instant = new Date(Date.UTC(2026, 10, 8, 1, 30));
    expect(localDateIn('America/Sao_Paulo', instant)).toBe('2026-11-07');
    expect(localDateIn('Europe/Lisbon', instant)).toBe('2026-11-08');
  } finally {
    Intl.DateTimeFormat.prototype.formatToParts = original;
  }
});

test('localDateIn uses the time zone, not UTC', () => {
  // 01:30 UTC de 8/11 ainda é 7/11 em São Paulo (UTC-3) e já é 8/11 em Lisboa.
  const instant = new Date(Date.UTC(2026, 10, 8, 1, 30));
  expect(localDateIn('America/Sao_Paulo', instant)).toBe('2026-11-07');
  expect(localDateIn('Europe/Lisbon', instant)).toBe('2026-11-08');
  expect(localDateIn('Pacific/Kiritimati', instant)).toBe('2026-11-08');
});
