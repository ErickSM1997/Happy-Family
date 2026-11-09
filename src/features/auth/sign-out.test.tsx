import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/design';
import { initI18n } from '@/lib/i18n';

import Settings from '../../app/(app)/settings/index';

const mockStats = jest.fn(async () => ({ count: 0, size: null }));
const mockSignOut = jest.fn(async () => undefined);

jest.mock('@powersync/react', () => ({ usePowerSync: () => ({ getUploadQueueStats: mockStats }) }));
jest.mock('@/features/auth/auth-service', () => ({ signOut: () => mockSignOut() }));
jest.mock('@/lib/notifications/register', () => ({ unregisterPush: async () => undefined }));
jest.mock('@/features/couple/photo', () => ({ usePhotoUrl: () => null }));
jest.mock('@/features/onboarding/pending-invite', () => ({ usePendingInvite: () => ({ remember: jest.fn() }) }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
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
    session: { user: { email: 'ana@exemplo.com' } },
    bootstrap: { isError: false, refetch: jest.fn() },
    data: {
      userId: 'a',
      profile: { id: 'a', name: 'Ana', photoPath: null, timezone: 'America/Sao_Paulo', pronoun: 'she', birthday: null },
      couple: { id: 'c1', startedOn: '2021-03-14', mySlot: 1, distanceMode: false },
      partner: { id: 'b', name: 'Bruno', slot: 2, timezone: 'America/Sao_Paulo', pronoun: 'he', birthday: null },
    },
  }),
}));

beforeAll(async () => {
  await initI18n('pt-BR');
});
beforeEach(() => {
  mockStats.mockClear();
  mockSignOut.mockClear();
});

const renderSettings = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ToastProvider>
        <Settings />
      </ToastProvider>
    </SafeAreaProvider>,
  );

test('sair com tudo enviado: o texto de sempre', async () => {
  await renderSettings();
  await fireEvent.press(screen.getByTestId('settings-sign-out'));
  expect(await screen.findByText('Seus dados continuam guardados. É só entrar de novo com o seu e-mail.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('settings-sign-out-confirm'));
  expect(mockSignOut).toHaveBeenCalled();
});

test('sair com alterações deste celular ainda não enviadas avisa que elas se perdem', async () => {
  mockStats.mockResolvedValueOnce({ count: 2, size: null });
  await renderSettings();
  await fireEvent.press(screen.getByTestId('settings-sign-out'));
  expect(await screen.findByText(/2 alterações feitas neste celular ainda não chegaram/)).toBeTruthy();
  expect(screen.queryByText(/Seus dados continuam guardados/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Sair mesmo assim' })).toBeTruthy();
});
