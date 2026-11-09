import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

import { registerForPush, unregisterPush } from './register';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { HIGH: 4 },
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'proj-123' } } } } }));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(async () => ({ error: null })) } }));
jest.mock('@/lib/kv', () => {
  const store = new Map<string, string>();
  return {
    kv: {
      get: jest.fn(async (k: string) => store.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => void store.set(k, v)),
      remove: jest.fn(async (k: string) => void store.delete(k)),
    },
  };
});

const N = Notifications as jest.Mocked<typeof Notifications>;
const rpc = supabase.rpc as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'ios';
});

test('com permissão, registra o token do aparelho no servidor', async () => {
  N.getPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
  N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]', type: 'expo' });
  await expect(registerForPush('Avisos')).resolves.toBe('granted');
  expect(N.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proj-123' });
  expect(rpc).toHaveBeenCalledWith('register_device', { p_token: 'ExponentPushToken[abc]', p_platform: 'ios' });
});

test('pede a permissão quando ainda não foi pedida; recusada, não registra', async () => {
  N.getPermissionsAsync.mockResolvedValue({ status: 'undetermined' } as never);
  N.requestPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);
  await expect(registerForPush('Avisos')).resolves.toBe('denied');
  expect(rpc).not.toHaveBeenCalled();
});

test('no Android cria o canal de avisos com o nome traduzido', async () => {
  Platform.OS = 'android';
  N.getPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
  N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[and]', type: 'expo' });
  await registerForPush('Avisos');
  expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('default', expect.objectContaining({ name: 'Avisos' }));
  expect(rpc).toHaveBeenCalledWith('register_device', { p_token: 'ExponentPushToken[and]', p_platform: 'android' });
});

test('na web não há aviso no aparelho', async () => {
  Platform.OS = 'web';
  await expect(registerForPush('Avisos')).resolves.toBe('unavailable');
  expect(N.getPermissionsAsync).not.toHaveBeenCalled();
});

test('ao sair, tira o token deste aparelho do servidor', async () => {
  N.getPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
  N.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[abc]', type: 'expo' });
  await registerForPush('Avisos');
  rpc.mockClear();
  await unregisterPush();
  expect(rpc).toHaveBeenCalledWith('unregister_device', { p_token: 'ExponentPushToken[abc]' });
});
