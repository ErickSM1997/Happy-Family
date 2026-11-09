import type { AbstractPowerSyncDatabase } from '@powersync/common';

import type { EventRow } from '@/lib/powersync/schema';

import { emptyEvent, type EventInput, eventDefaults, eventFromRow, saveEvent, softDeleteEvent, validateEvent } from './events-repo';
import { expandOccurrences } from './occurrences';
import { ev } from './test-utils';

jest.mock('expo-crypto', () => ({ randomUUID: () => '11111111-2222-4333-8444-555555555555' }));

const base: EventInput = { ...emptyEvent('2026-11-20'), title: 'Jantar' };

test('padrões por tipo', () => {
  expect(eventDefaults('birthday')).toEqual({ allDay: true, repeat: 'yearly', reminders: 1 | 8 });
  expect(eventDefaults('anniversary')).toEqual({ allDay: true, repeat: 'yearly', reminders: 1 | 8 });
  expect(eventDefaults('reunion')).toEqual({ reminders: 4 });
  expect(eventDefaults('trip')).toEqual({ allDay: true, reminders: 4 });
  expect(eventDefaults('event')).toEqual({ reminders: 2 });
});

test('valida título, horas e fim depois do começo', () => {
  expect(validateEvent(base)).toEqual({});
  expect(validateEvent({ ...base, title: '   ' })).toEqual({ title: 'required' });
  expect(validateEvent({ ...base, title: 'x'.repeat(121) })).toEqual({ title: 'tooLong' });
  expect(validateEvent({ ...base, startTime: '25:00' })).toEqual({ startTime: 'invalid' });
  expect(validateEvent({ ...base, endDate: '2026-11-19' })).toEqual({ end: 'beforeStart' });
  expect(validateEvent({ ...base, startTime: '20:00', endTime: '19:30' })).toEqual({ end: 'beforeStart' });
  expect(validateEvent({ ...base, allDay: true, startTime: '20:00', endTime: '19:30' })).toEqual({});
  expect(validateEvent({ ...base, repeat: 'weekly', repeatUntil: '2026-11-01' })).toEqual({ until: 'beforeStart' });
});

function fakeDb() {
  const calls: { sql: string; params: unknown[] }[] = [];
  const db = { execute: jest.fn(async (sql: string, params: unknown[] = []) => void calls.push({ sql, params })) };
  return { db: db as unknown as AbstractPowerSyncDatabase, calls };
}

test('saveEvent grava a linha nova com fuso e casal e devolve o id', async () => {
  const { db, calls } = fakeDb();
  const id = await saveEvent(db, { ...base, title: '  Jantar  ', location: '  ' }, { coupleId: 'c1', userId: 'a', timezone: 'Europe/Lisbon' });
  expect(id).toBe('11111111-2222-4333-8444-555555555555');
  expect(calls).toHaveLength(1);
  expect(calls[0]?.sql).toMatch(/^insert into events/);
  expect(calls[0]?.params).toEqual(
    expect.arrayContaining([id, 'c1', 'a', 'Jantar', 'event', '2026-11-20', '20:00:00', '21:00:00', 'Europe/Lisbon', null]),
  );
});

test('saveEvent de dia inteiro grava sem hora; edição não troca autor nem casal e usa o fuso de quem editou', async () => {
  const { db, calls } = fakeDb();
  await saveEvent(db, { ...base, id: 'e1', allDay: true }, { coupleId: 'c1', userId: 'a', timezone: 'Europe/Lisbon' });
  expect(calls[0]?.sql).toMatch(/^update events set/);
  expect(calls[0]?.sql).not.toMatch(/created_by|couple_id/);
  expect(calls[0]?.params).toEqual(expect.arrayContaining([null, 'Europe/Lisbon', 'e1']));
});

test('editar de outro fuso leva junto os dias da semana e o fim da repetição', () => {
  // Terça e quinta às 22h em São Paulo = quarta e sexta à 1h em Lisboa.
  const row = ev({
    id: 'e1',
    start_date: '2026-11-10',
    start_time: '22:00:00',
    end_date: '2026-11-10',
    end_time: '23:00:00',
    timezone: 'America/Sao_Paulo',
    repeat: 'weekly',
    repeat_weekdays: (1 << 2) | (1 << 4),
    repeat_until: '2026-12-31',
  });
  const input = eventFromRow(row, 'Europe/Lisbon');
  expect(input).toEqual(
    expect.objectContaining({ startDate: '2026-11-11', startTime: '01:00', repeatWeekdays: (1 << 3) | (1 << 5), repeatUntil: '2027-01-01' }),
  );

  // Abrir e salvar sem mexer em nada não muda nenhuma das vezes da série.
  const saved = ev({
    ...row,
    start_date: input.startDate,
    start_time: `${input.startTime}:00`,
    end_date: input.endDate,
    end_time: `${input.endTime}:00`,
    timezone: 'Europe/Lisbon',
    repeat_weekdays: input.repeatWeekdays,
    repeat_until: input.repeatUntil,
  });
  const instants = (event: EventRow) => expandOccurrences([event], '2026-11-01', '2027-01-31', 'Europe/Lisbon').map((o) => o.startInstant);
  expect(instants(saved)).toEqual(instants(row));
  expect(instants(row)).toHaveLength(16);
});

test('excluir marca deleted_at', async () => {
  const { db, calls } = fakeDb();
  await softDeleteEvent(db, 'e1');
  expect(calls[0]?.sql).toBe('update events set deleted_at = ? where id = ?');
});
