import { expandOccurrences } from '@/features/agenda/occurrences';
import { ev } from '@/features/agenda/test-utils';
import { instantOf, zonedParts } from '@/lib/dates/zone';

import { countdown, nextReunion, overlapToday } from './model';

const at = (iso: string) => Date.parse(iso);
const local = (ms: number, tz: string) => {
  const p = zonedParts(ms, tz);
  return `${String(Math.floor(p.minutes / 60)).padStart(2, '0')}:${String(p.minutes % 60).padStart(2, '0')}`;
};

test('São Paulo e Lisboa: os dois acordados das 8h às 20h de São Paulo', () => {
  const now = at('2026-11-08T15:00:00Z');
  const me = { timezone: 'America/Sao_Paulo', awakeFrom: '08:00', awakeUntil: '23:00' };
  const partner = { timezone: 'Europe/Lisbon', awakeFrom: '08:00', awakeUntil: '23:00' };
  const window = overlapToday(me, partner, now);
  expect(window && [local(window.startMs, me.timezone), local(window.endMs, me.timezone)]).toEqual(['08:00', '20:00']);
});

test('sem horário em comum', () => {
  const now = at('2026-11-08T15:00:00Z');
  const me = { timezone: 'America/Sao_Paulo', awakeFrom: '08:00', awakeUntil: '23:00' };
  const partner = { timezone: 'Asia/Tokyo', awakeFrom: '12:00', awakeUntil: '14:00' };
  expect(overlapToday(me, partner, now)).toBeNull();
});

test('quem dorme depois da meia-noite: janela atravessando a meia-noite', () => {
  const now = at('2026-11-08T22:00:00Z');
  const me = { timezone: 'America/Sao_Paulo', awakeFrom: '18:00', awakeUntil: '01:00' };
  const partner = { timezone: 'Europe/Lisbon', awakeFrom: '08:00', awakeUntil: '23:00' };
  const window = overlapToday(me, partner, now);
  expect(window && [local(window.startMs, me.timezone), local(window.endMs, me.timezone)]).toEqual(['18:00', '20:00']);
});

test('próximo reencontro e contagem regressiva', () => {
  const occ = expandOccurrences(
    [
      ev({ id: 'jantar', kind: 'event', start_date: '2026-11-20', end_date: '2026-11-20' }),
      ev({ id: 'volta', kind: 'reunion', start_date: '2026-11-20', end_date: '2026-11-22', start_time: '18:30:00', end_time: '10:00:00' }),
      ev({ id: 'antigo', kind: 'reunion', start_date: '2026-10-01', end_date: '2026-10-01' }),
    ],
    '2026-11-08',
    '2027-11-08',
    'America/Sao_Paulo',
  );
  const now = at('2026-11-08T15:00:00Z');
  const next = nextReunion(occ, now, 'America/Sao_Paulo');
  expect(next?.eventId).toBe('volta');
  expect(countdown(now, instantOf('2026-11-20', '18:30', 'America/Sao_Paulo'))).toEqual({ days: 12, hours: 6 });
  expect(countdown(now, now - 1000)).toEqual({ days: 0, hours: 0 });
});
