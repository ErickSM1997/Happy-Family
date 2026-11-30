import { fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/lib/i18n';
import type { IdeaCardRow } from '@/lib/powersync/schema';

import { SwipeDeck } from './SwipeDeck';

jest.mock('@/design/motion', () => ({ ...jest.requireActual('@/design/motion'), useReduceMotion: () => true }));

const card = (id: number, title: string): IdeaCardRow =>
  ({
    id: String(id),
    content: JSON.stringify({ 'pt-BR': { title, why: 'Porque é bom.', how: 'Assim.' } }),
    duration: 'evening',
    energy: 'low',
    place: 'home',
    cost: 'free',
    premium: 0,
  }) as IdeaCardRow;

beforeAll(async () => {
  await initI18n('pt-BR');
});

test('curtir e dispensar pelos botões', async () => {
  const onSwipe = jest.fn();
  const cards = [card(4, 'Noite de jogos de tabuleiro'), card(5, 'Spa em casa')];
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <GestureHandlerRootView>
        <SwipeDeck cards={cards} onSwipe={onSwipe} />
      </GestureHandlerRootView>
    </SafeAreaProvider>,
  );
  expect(screen.getByText('Noite de jogos de tabuleiro')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Curtir' }));
  expect(onSwipe).toHaveBeenLastCalledWith(cards[0], true);
  await fireEvent.press(screen.getByRole('button', { name: 'Dispensar' }));
  expect(onSwipe).toHaveBeenLastCalledWith(cards[0], false);
});
