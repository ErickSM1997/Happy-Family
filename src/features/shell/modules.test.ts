import { TABS } from './modules';

test('a barra mostra Início, Agenda, Afazeres e Mais (Nós fica dentro de Mais)', () => {
  expect(TABS.filter((t) => t.enabled).map((t) => t.id)).toEqual(['home', 'calendar', 'todo', 'more']);
});
