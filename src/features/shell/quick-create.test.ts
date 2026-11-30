import { quickCreateTarget } from './quick-create';

test('o "+" de cada aba leva para a criação certa', () => {
  expect(quickCreateTarget('home', 'tasks', null)).toBe('/create');
  expect(quickCreateTarget('more', 'tasks', null)).toBe('/create');
  expect(quickCreateTarget('calendar', 'tasks', '2026-11-20')).toEqual({ pathname: '/event/edit', params: { date: '2026-11-20' } });
  expect(quickCreateTarget('calendar', 'tasks', null)).toEqual({ pathname: '/event/edit', params: {} });
  expect(quickCreateTarget('todo', 'tasks', null)).toBe('/task/edit');
  expect(quickCreateTarget('todo', 'lists', null)).toBe('/list/edit');
});

test('na aba Nós o "+" abre a criação com as opções do casal', () => {
  expect(quickCreateTarget('us', 'tasks', null)).toEqual({ pathname: '/create', params: { scope: 'us' } });
});
