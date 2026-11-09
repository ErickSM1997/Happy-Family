import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/design';
import { initI18n } from '@/lib/i18n';

import EventEditScreen from '../../app/(app)/event/edit';

const mockExecute = jest.fn(async () => undefined);
const mockBack = jest.fn();

jest.mock('@powersync/react', () => ({
  useQuery: () => ({ data: [], isLoading: false }),
  usePowerSync: () => ({ execute: mockExecute }),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'novo-id' }));
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), push: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => ({ date: '2026-11-20' }),
}));
jest.mock('@/features/shell/AppScreen', () => ({
  AppScreen: ({ header, children, footer }: { header?: ReactNode; children: ReactNode; footer?: ReactNode }) => (
    <>
      {header}
      {children}
      {footer}
    </>
  ),
}));
jest.mock('@/features/shell/useMe', () => ({
  useMe: () => ({
    data: {
      userId: 'a',
      profile: { id: 'a', name: 'Ana', timezone: 'America/Sao_Paulo', pronoun: 'she', birthday: null },
      couple: { id: 'c1', startedOn: '2021-03-14', mySlot: 1, distanceMode: false },
      partner: { id: 'b', name: 'Bruno', slot: 2, timezone: 'America/Sao_Paulo', pronoun: 'he', birthday: null },
    },
  }),
}));

beforeAll(async () => {
  await initI18n('pt-BR');
});
beforeEach(() => {
  mockExecute.mockClear();
  mockBack.mockClear();
});

const renderForm = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ToastProvider>
        <EventEditScreen />
      </ToastProvider>
    </SafeAreaProvider>,
  );

test('folha de evento mostra os erros em pt-BR e não salva', async () => {
  await renderForm();
  await fireEvent.changeText(screen.getByTestId('event-start-time'), '2500');
  await fireEvent.press(screen.getByTestId('event-save'));
  expect(screen.getByText('Dê um nome ao evento.')).toBeTruthy();
  expect(screen.getByText('Escreva a hora assim: 20:00.')).toBeTruthy();
  expect(mockExecute).not.toHaveBeenCalled();
});

test('folha de evento salva e fecha', async () => {
  await renderForm();
  await fireEvent.changeText(screen.getByTestId('event-title-input'), 'Jantar');
  await fireEvent.press(screen.getByText('Do Bruno'));
  await fireEvent.press(screen.getByTestId('event-save'));
  expect(mockExecute).toHaveBeenCalledTimes(1);
  expect(mockExecute).toHaveBeenCalledWith(expect.stringMatching(/^insert into events/), expect.arrayContaining(['Jantar', 'b', 'c1']));
  expect(mockBack).toHaveBeenCalled();
});
