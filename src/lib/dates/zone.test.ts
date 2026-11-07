import { instantOf, minutesToTime, timeToMinutes, zonedParts } from './zone';

const iso = (ms: number) => new Date(ms).toISOString();

test('relógio do lugar para instante e de volta', () => {
  expect(iso(instantOf('2026-11-20', '20:00', 'America/Sao_Paulo'))).toBe('2026-11-20T23:00:00.000Z');
  expect(iso(instantOf('2026-11-20', '20:00', 'Europe/Lisbon'))).toBe('2026-11-20T20:00:00.000Z');
  expect(zonedParts(Date.parse('2026-11-20T23:00:00Z'), 'Europe/Lisbon')).toEqual({ date: '2026-11-20', minutes: 23 * 60 });
  expect(zonedParts(Date.parse('2026-11-21T02:30:00Z'), 'America/Sao_Paulo')).toEqual({ date: '2026-11-20', minutes: 23 * 60 + 30 });
});

test('dia inteiro começa à meia-noite do lugar', () => {
  expect(iso(instantOf('2026-11-20', null, 'America/Sao_Paulo'))).toBe('2026-11-20T03:00:00.000Z');
});

test('horário de verão: 19h continua 19h em Nova York', () => {
  expect(iso(instantOf('2026-03-07', '19:00', 'America/New_York'))).toBe('2026-03-08T00:00:00.000Z');
  expect(iso(instantOf('2026-03-09', '19:00', 'America/New_York'))).toBe('2026-03-09T23:00:00.000Z');
  expect(zonedParts(Date.parse('2026-03-09T23:00:00Z'), 'America/New_York')).toEqual({ date: '2026-03-09', minutes: 19 * 60 });
});

test('horas em texto', () => {
  expect(timeToMinutes('07:30')).toBe(450);
  expect(timeToMinutes('20:00:00')).toBe(1200);
  expect(minutesToTime(450)).toBe('07:30');
  expect(minutesToTime(0)).toBe('00:00');
});
