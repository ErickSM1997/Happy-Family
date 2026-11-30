import type { IdeaCardRow } from '@/lib/powersync/schema';

import { deck, filterIdeas, ideaContent } from './catalog';

const card = (id: number, over: Partial<IdeaCardRow> = {}): IdeaCardRow =>
  ({
    id: String(id),
    content: JSON.stringify({ 'pt-BR': { title: `Ideia ${id}`, why: 'Porque sim.', how: 'Assim.' } }),
    duration: 'evening',
    energy: 'low',
    place: 'home',
    cost: 'free',
    premium: 0,
    ...over,
  }) as IdeaCardRow;

const cards = [
  card(1),
  card(2, { duration: 'short', energy: 'high', place: 'out' }),
  card(3, { duration: 'day', energy: 'medium', place: 'full_day' }),
  card(4, { duration: 'short', energy: 'low', place: 'talk' }),
];

test('filtros por tempo, energia e lugar se somam', () => {
  expect(filterIdeas(cards, {}).map((c) => c.id)).toEqual(['1', '2', '3', '4']);
  expect(filterIdeas(cards, { duration: ['short'] }).map((c) => c.id)).toEqual(['2', '4']);
  expect(filterIdeas(cards, { duration: ['short'], energy: ['low'] }).map((c) => c.id)).toEqual(['4']);
  expect(filterIdeas(cards, { place: ['home', 'full_day'] }).map((c) => c.id)).toEqual(['1', '3']);
  expect(filterIdeas(cards, { duration: [], place: [] }).map((c) => c.id)).toEqual(['1', '2', '3', '4']);
});

test('o deck esconde o que eu já curti ou dispensei', () => {
  const mine = [
    { idea_id: 2, liked: 1 },
    { idea_id: 3, liked: 0 },
  ];
  expect(deck(cards, mine).map((c) => c.id)).toEqual(['1', '4']);
});

test('conteúdo do cartão no idioma, com o pt-BR de reserva', () => {
  expect(ideaContent(cards[0]!, 'es')).toEqual({ title: 'Ideia 1', why: 'Porque sim.', how: 'Assim.' });
  expect(ideaContent(card(9, { content: 'quebrado' }), 'pt-BR')).toEqual({ title: '', why: '', how: '' });
});
