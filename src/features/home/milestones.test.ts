import { milestoneOn } from './milestones';

test('dia 100, 500, 1000 e a cada 1000 (o contador mostra o mesmo número)', () => {
  // Começaram em 14/3/2021: o dia 100 é 21/6/2021.
  expect(milestoneOn('2021-03-14', '2021-06-21')).toEqual({ kind: 'days', value: 100 });
  expect(milestoneOn('2021-03-14', '2021-06-22')).toBeNull();
  expect(milestoneOn('2021-03-14', '2022-07-26')).toEqual({ kind: 'days', value: 500 });
  expect(milestoneOn('2021-03-14', '2023-12-08')).toEqual({ kind: 'days', value: 1000 });
  expect(milestoneOn('2021-03-14', '2026-09-03')).toEqual({ kind: 'days', value: 2000 });
});

test('todo aniversário em anos', () => {
  expect(milestoneOn('2021-03-14', '2022-03-14')).toEqual({ kind: 'years', value: 1 });
  expect(milestoneOn('2021-03-14', '2026-03-14')).toEqual({ kind: 'years', value: 5 });
  expect(milestoneOn('2021-03-14', '2021-03-14')).toBeNull();
});

test('quem começou em 29/2 comemora em 28/2 nos anos comuns', () => {
  expect(milestoneOn('2024-02-29', '2025-02-28')).toEqual({ kind: 'years', value: 1 });
  expect(milestoneOn('2024-02-29', '2028-02-29')).toEqual({ kind: 'years', value: 4 });
  expect(milestoneOn('2024-02-29', '2028-02-28')).toBeNull();
});
