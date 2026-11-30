import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/design';
import { initI18n } from '@/lib/i18n';
import type { PollOptionRow, PollRow, PollVoteRow } from '@/lib/powersync/schema';

import PollDetail from '../../app/(app)/poll/[id]';

const mockVote = jest.fn(async (_input: unknown) => undefined);
const mockDraw = jest.fn(async (_id: string) => 'o2');
let mockPoll: { poll: PollRow | null; options: PollOptionRow[]; myVote: PollVoteRow | null; isLoading: boolean };

jest.mock('./usePolls', () => ({ usePoll: () => mockPoll }));
jest.mock('./polls-repo', () => ({ castVote: (_db: unknown, input: unknown) => mockVote(input), softDeletePoll: jest.fn() }));
jest.mock('./polls-api', () => ({ drawPoll: (id: string) => mockDraw(id), DrawOfflineError: class extends Error {} }));
jest.mock('@powersync/react', () => ({ usePowerSync: () => ({}) }));
jest.mock('@/lib/network', () => ({ useOnline: () => true }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useLocalSearchParams: () => ({ id: 'p1' }) }));
jest.mock('@/features/shell/AppScreen', () => ({
  AppScreen: ({ header, children }: { header?: ReactNode; children: ReactNode }) => (
    <>
      {header}
      {children}
    </>
  ),
}));
jest.mock('@/features/shell/useMe', () => ({
  useMe: () => ({
    data: {
      userId: 'a',
      couple: { id: 'c1', mySlot: 1 },
      partner: { id: 'b', name: 'Bruno', slot: 2 },
    },
  }),
}));

const poll = (over: Partial<PollRow>): PollRow =>
  ({
    id: 'p1',
    couple_id: 'c1',
    question: 'Pizza ou hambúrguer?',
    voted_1_at: null,
    voted_2_at: null,
    vote_1_option: null,
    vote_2_option: null,
    closed_at: null,
    drawn_option_id: null,
    drawn_at: null,
    ...over,
  }) as PollRow;
const options = [
  { id: 'o1', poll_id: 'p1', label: 'Pizza', position: 0 },
  { id: 'o2', poll_id: 'p1', label: 'Hambúrguer', position: 1 },
] as PollOptionRow[];

beforeAll(async () => {
  await initI18n('pt-BR');
});
beforeEach(() => {
  mockVote.mockClear();
  mockDraw.mockClear();
});

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ToastProvider>
        <PollDetail />
      </ToastProvider>
    </SafeAreaProvider>,
  );

test('votar grava o voto em segredo', async () => {
  mockPoll = { poll: poll({ voted_2_at: 'x' }), options, myVote: null, isLoading: false };
  await renderScreen();
  expect(screen.getByText('Seu voto fica em segredo até Bruno votar.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Votar em Pizza' }));
  expect(mockVote).toHaveBeenCalledWith({ pollId: 'p1', coupleId: 'c1', userId: 'a', optionId: 'o1' });
});

test('com votos diferentes aparece Sortear, e o resultado mostra o voto de cada um', async () => {
  mockPoll = {
    poll: poll({ voted_1_at: 'x', voted_2_at: 'y', closed_at: 'z', vote_1_option: 'o1', vote_2_option: 'o2' }),
    options,
    myVote: { option_id: 'o1' } as PollVoteRow,
    isLoading: false,
  };
  await renderScreen();
  expect(screen.getByText('Deu empate')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sortear' }));
  expect(mockDraw).toHaveBeenCalledWith('p1');
});

test('votos iguais: mostra a escolha dos dois, sem sorteio', async () => {
  mockPoll = {
    poll: poll({ voted_1_at: 'x', voted_2_at: 'y', closed_at: 'z', vote_1_option: 'o2', vote_2_option: 'o2' }),
    options,
    myVote: { option_id: 'o2' } as PollVoteRow,
    isLoading: false,
  };
  await renderScreen();
  expect(screen.getByText('Vocês dois escolheram')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Sortear' })).toBeNull();
});
