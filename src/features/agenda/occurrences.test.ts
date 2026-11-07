import type { EventRow } from '@/lib/powersync/schema';

import { expandOccurrences, occurrencesOn } from './occurrences';

function ev(partial: Partial<EventRow> & { id: string }): EventRow {
  return {
    couple_id: 'c1',
    created_by: 'a',
    created_at: '2026-11-01T12:00:00Z',
    updated_at: '2026-11-01T12:00:00Z',
    deleted_at: null,
    title: 'Evento',
    kind: 'event',
    start_date: '2026-11-20',
    start_time: null,
    end_date: '2026-11-20',
    end_time: null,
    timezone: 'America/Sao_Paulo',
    location: null,
    notes: null,
    category_id: null,
    owner_id: null,
    repeat: 'none',
    repeat_interval: 1,
    repeat_weekdays: 0,
    repeat_until: null,
    reminders: 0,
    ...partial,
  };
}

const call = ev({ id: 'call', title: 'Ligação', start_time: '20:00:00', end_time: '21:00:00' });
const late = ev({ id: 'late', title: 'Filme', start_time: '22:30:00', end_time: '23:59:00' });
const allDay = ev({ id: 'day', title: 'Aniversário', kind: 'birthday', repeat: 'yearly', start_date: '1994-11-20', end_date: '1994-11-20' });

test('Ana em São Paulo e Bruno em Lisboa veem o evento na hora de cada um', () => {
  const sp = expandOccurrences([call], '2026-11-01', '2026-11-30', 'America/Sao_Paulo');
  const lisbon = expandOccurrences([call], '2026-11-01', '2026-11-30', 'Europe/Lisbon');
  expect(sp).toEqual([expect.objectContaining({ eventId: 'call', startDate: '2026-11-20', startMinutes: 20 * 60, allDay: false })]);
  expect(lisbon).toEqual([expect.objectContaining({ eventId: 'call', startDate: '2026-11-20', startMinutes: 23 * 60 })]);
});

test('a hora do par pode cair no dia seguinte', () => {
  const lisbon = expandOccurrences([late], '2026-11-01', '2026-11-30', 'Europe/Lisbon');
  expect(lisbon).toEqual([expect.objectContaining({ startDate: '2026-11-21', startMinutes: 90, occurrenceDate: '2026-11-20' })]);
});

test('dia inteiro fica no mesmo dia para os dois e repete todo ano', () => {
  for (const tz of ['America/Sao_Paulo', 'Europe/Lisbon', 'Asia/Tokyo']) {
    const list = expandOccurrences([allDay], '2026-11-01', '2026-11-30', tz);
    expect(list).toEqual([expect.objectContaining({ startDate: '2026-11-20', endDate: '2026-11-20', allDay: true, startMinutes: null })]);
  }
});

test('viagem de vários dias aparece em cada dia, mesmo começando antes da janela', () => {
  const trip = ev({ id: 'trip', kind: 'trip', start_date: '2026-11-19', end_date: '2026-11-22' });
  const list = expandOccurrences([trip], '2026-11-21', '2026-11-30', 'America/Sao_Paulo');
  expect(list).toHaveLength(1);
  expect(occurrencesOn(list, '2026-11-21').map((o) => o.eventId)).toEqual(['trip']);
  expect(occurrencesOn(list, '2026-11-23')).toEqual([]);
});

test('excluídos não aparecem e a ordem é dia inteiro, depois por hora', () => {
  const gone = ev({ id: 'gone', deleted_at: '2026-11-02T00:00:00Z' });
  const morning = ev({ id: 'morning', start_time: '08:00:00', end_time: '09:00:00' });
  const list = expandOccurrences([call, gone, morning, allDay], '2026-11-20', '2026-11-20', 'America/Sao_Paulo');
  expect(list.map((o) => o.eventId)).toEqual(['day', 'morning', 'call']);
});

test('semanal às 19h em Nova York continua às 19h depois do horário de verão', () => {
  const weekly = ev({
    id: 'w',
    timezone: 'America/New_York',
    start_date: '2026-03-02',
    end_date: '2026-03-02',
    start_time: '19:00:00',
    end_time: '20:00:00',
    repeat: 'weekly',
  });
  const list = expandOccurrences([weekly], '2026-03-01', '2026-03-16', 'America/New_York');
  expect(list.map((o) => [o.startDate, o.startMinutes])).toEqual([
    ['2026-03-02', 19 * 60],
    ['2026-03-09', 19 * 60],
    ['2026-03-16', 19 * 60],
  ]);
});
