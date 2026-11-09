import { formatDayHeading, formatMonthYear, formatShortDate, weekdayLabels } from './format';

test('datas da agenda em pt-BR, sem depender do fuso do aparelho', () => {
  expect(formatDayHeading('2026-11-20', 'pt-BR')).toBe('sexta-feira, 20 de novembro');
  expect(formatShortDate('2026-11-20', 'pt-BR')).toBe('20 de nov.');
  expect(formatMonthYear(2026, 11, 'pt-BR')).toBe('novembro de 2026');
});

test('dias da semana a partir do primeiro dia da região', () => {
  expect(weekdayLabels('pt-BR', 0, 'narrow')).toEqual(['D', 'S', 'T', 'Q', 'Q', 'S', 'S']);
  expect(weekdayLabels('pt-BR', 1, 'short')[0]).toBe('seg.');
  expect(weekdayLabels('pt-BR', 1, 'long')[6]).toBe('domingo');
});
