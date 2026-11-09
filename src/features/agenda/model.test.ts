import { buildMonth } from './model';
import { expandOccurrences } from './occurrences';
import { ev } from './test-utils';

const occ = expandOccurrences(
  [ev({ id: 'dinner', start_date: '2026-11-20', end_date: '2026-11-20' }), ev({ id: 'trip', start_date: '2026-11-27', end_date: '2026-11-29' })],
  '2026-10-25',
  '2026-12-06',
  'America/Sao_Paulo',
);

test('buildMonth com a semana começando no domingo', () => {
  const cells = buildMonth(2026, 11, 0, occ, '2026-11-07', '2026-11-20');
  expect(cells[0]?.date).toBe('2026-11-01');
  expect(cells).toHaveLength(35);
  const day20 = cells.find((c) => c.date === '2026-11-20');
  expect(day20).toEqual(expect.objectContaining({ inMonth: true, isSelected: true, isToday: false }));
  expect(day20?.dots.map((o) => o.eventId)).toEqual(['dinner']);
  expect(cells.find((c) => c.date === '2026-11-07')?.isToday).toBe(true);
  expect(cells.filter((c) => c.dots.some((o) => o.eventId === 'trip')).map((c) => c.date)).toEqual([
    '2026-11-27',
    '2026-11-28',
    '2026-11-29',
  ]);
});

test('buildMonth com a semana começando na segunda', () => {
  const cells = buildMonth(2026, 11, 1, occ, '2026-11-07', null);
  expect(cells[0]).toEqual(expect.objectContaining({ date: '2026-10-26', inMonth: false }));
  expect(cells.at(-1)?.date).toBe('2026-12-06');
  expect(cells.some((c) => c.isSelected)).toBe(false);
});
