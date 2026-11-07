import {
  addDays,
  addMonthsClamped,
  addYearsClamped,
  daysBetween,
  fromDayNumber,
  monthGrid,
  startOfWeek,
  toDayNumber,
  weekdayOf,
} from './civil';

test('número do dia ida e volta', () => {
  expect(toDayNumber('1970-01-01')).toBe(0);
  expect(fromDayNumber(toDayNumber('2026-11-07'))).toBe('2026-11-07');
  expect(fromDayNumber(toDayNumber('1900-03-01'))).toBe('1900-03-01');
});

test('somar dias atravessa mês e ano', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  expect(daysBetween('2026-11-01', '2026-11-07')).toBe(6);
});

test('dia da semana: 0 = domingo', () => {
  expect(weekdayOf('2026-11-07')).toBe(6);
  expect(weekdayOf('2026-11-08')).toBe(0);
});

test('meses e anos com o dia limitado ao tamanho do mês', () => {
  expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonthsClamped('2026-01-31', 13)).toBe('2027-02-28');
  expect(addMonthsClamped('2026-11-15', -12)).toBe('2025-11-15');
  expect(addYearsClamped('2024-02-29', 1)).toBe('2025-02-28');
  expect(addYearsClamped('2024-02-29', 4)).toBe('2028-02-29');
});

test('início da semana conforme a região', () => {
  expect(startOfWeek('2026-11-07', 0)).toBe('2026-11-01');
  expect(startOfWeek('2026-11-07', 1)).toBe('2026-11-02');
  expect(startOfWeek('2026-11-08', 1)).toBe('2026-11-02');
});

test('grade do mês em semanas completas', () => {
  const sunday = monthGrid(2026, 11, 0);
  expect(sunday[0]).toBe('2026-11-01');
  expect(sunday.length % 7).toBe(0);
  expect(sunday.at(-1)).toBe('2026-12-05');
  const monday = monthGrid(2026, 11, 1);
  expect(monday[0]).toBe('2026-10-26');
  expect(monday.at(-1)).toBe('2026-12-06');
});
