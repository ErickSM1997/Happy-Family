import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/design';
import { initI18n } from '@/lib/i18n';

import QuestionToday from '../../app/(app)/question/index';
import type { DailyQuestion } from './useDailyQuestion';

const mockSave = jest.fn(async (_input: unknown) => undefined);
let mockState: DailyQuestion;

jest.mock('./useDailyQuestion', () => ({ useDailyQuestion: () => mockState }));
jest.mock('./answers-repo', () => ({ saveAnswer: (_db: unknown, input: unknown) => mockSave(input) }));
jest.mock('@powersync/react', () => ({ usePowerSync: () => ({}) }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('@/features/shell/AppScreen', () => ({
  AppScreen: ({ header, children }: { header?: ReactNode; children: ReactNode }) => (
    <>
      {header}
      {children}
    </>
  ),
}));

const base: DailyQuestion = {
  status: 'ready',
  coupleId: 'c1',
  userId: 'a',
  mySlot: 1,
  partnerName: 'Bruno',
  hasPartner: true,
  today: '2026-11-30',
  question: { id: 30, theme: 'gratitude', text: 'Pelo que você agradece hoje?' },
  mine: null,
  state: 'answer',
  partnerAnswered: false,
  partnerText: null,
  revealedAt: null,
  streak: { current: 2, record: 5 },
};

beforeAll(async () => {
  await initI18n('pt-BR');
});
beforeEach(() => {
  mockSave.mockClear();
  mockState = base;
});

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ToastProvider>
        <QuestionToday />
      </ToastProvider>
    </SafeAreaProvider>,
  );

test('responder mostra que o par já respondeu, sem o texto dele', async () => {
  mockState = { ...base, partnerAnswered: true };
  await renderScreen();
  expect(screen.getByText('Pelo que você agradece hoje?')).toBeTruthy();
  expect(screen.getByText('Bruno já respondeu. Responda para ver.')).toBeTruthy();
  expect(screen.getByText('2 dias seguidos')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Sua resposta'), 'Pelo café da manhã juntos.');
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar resposta' }));
  expect(mockSave).toHaveBeenCalledWith({
    coupleId: 'c1',
    userId: 'a',
    day: '2026-11-30',
    questionId: 30,
    text: 'Pelo café da manhã juntos.',
  });
});

test('aguardando mostra a minha resposta e espera o par', async () => {
  mockState = { ...base, state: 'waiting', mine: { text: 'Pelo café.' } };
  await renderScreen();
  expect(screen.getByText('Pelo café.')).toBeTruthy();
  expect(screen.getByText('Esperando Bruno responder')).toBeTruthy();
});

test('revelado mostra as duas respostas e deixa editar a minha', async () => {
  mockState = {
    ...base,
    state: 'revealed',
    mine: { text: 'Pelo café.' },
    partnerAnswered: true,
    partnerText: 'Pelas risadas de ontem.',
    revealedAt: '2026-11-30T21:00:00Z',
  };
  await renderScreen();
  expect(screen.getByText('Pelo café.')).toBeTruthy();
  expect(screen.getByText('Pelas risadas de ontem.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Editar minha resposta' }));
  await fireEvent.changeText(screen.getByLabelText('Sua resposta'), 'Pelo café, e por você.');
  await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ text: 'Pelo café, e por você.' }));
});

test('sozinho, a pergunta convida o par em vez de pedir a resposta', async () => {
  mockState = { ...base, hasPartner: false, partnerName: null };
  await renderScreen();
  expect(screen.getByText('A pergunta do dia é para vocês dois')).toBeTruthy();
  expect(screen.queryByLabelText('Sua resposta')).toBeNull();
});
