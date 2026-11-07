import { getCalendars } from 'expo-localization';

import { firstWeekday } from './week';

jest.mock('expo-localization', () => ({ getCalendars: jest.fn() }));
const calendars = getCalendars as jest.Mock;

test('semana começa no dia da região do aparelho', () => {
  calendars.mockReturnValue([{ firstWeekday: 1 }]);
  expect(firstWeekday()).toBe(0);
  calendars.mockReturnValue([{ firstWeekday: 2 }]);
  expect(firstWeekday()).toBe(1);
});

test('sem informação da região, domingo', () => {
  calendars.mockReturnValue([]);
  expect(firstWeekday()).toBe(0);
  calendars.mockImplementation(() => {
    throw new Error('indisponível');
  });
  expect(firstWeekday()).toBe(0);
});
