import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/lib/i18n';

import NotificationSettings from '../../app/(app)/settings/notifications';

const mockExecute = jest.fn(async (_sql: string, _args: unknown[]) => undefined);
const row = {
  id: 'a',
  all_enabled: 1,
  task_assigned: 1,
  task_completed: 1,
  task_nudge: 1,
  event_reminder: 1,
  important_date: 1,
  milestone: 1,
  daily_question: 1,
  question_time: '20:00:00',
  question_answered: 1,
  poll_created: 1,
  poll_closed: 1,
  idea_match: 1,
  plan_scheduled: 1,
  note_new: 1,
};

jest.mock('@powersync/react', () => ({ usePowerSync: () => ({ execute: mockExecute }), useQuery: () => ({ data: [row] }) }));
jest.mock('@/lib/notifications/register', () => ({ pushPermission: async () => 'granted', registerForPush: jest.fn() }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/features/shell/useMe', () => ({ useMe: () => ({ data: { userId: 'a' } }) }));
jest.mock('@/features/shell/AppScreen', () => ({
  AppScreen: ({ header, children }: { header?: ReactNode; children: ReactNode }) => (
    <>
      {header}
      {children}
    </>
  ),
}));

beforeAll(async () => {
  await initI18n('pt-BR');
});

test('o horário da pergunta do dia mostra o salvo e grava só quando a hora é válida', async () => {
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <NotificationSettings />
    </SafeAreaProvider>,
  );
  const field = await screen.findByTestId('pref-question-time');
  expect(field.props.value).toBe('20:00');
  expect(screen.getByTestId('pref-note_new')).toBeTruthy();

  await fireEvent.changeText(field, '21');
  expect(mockExecute).not.toHaveBeenCalled();
  await fireEvent.changeText(field, '2130');
  expect(mockExecute).toHaveBeenCalledWith('update notification_prefs set question_time = ? where id = ?', ['21:30', 'a']);
});
