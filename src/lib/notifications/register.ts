// Avisos no celular: permissão, token do Expo Push e registro do aparelho no servidor.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { kv } from '@/lib/kv';
import { supabase } from '@/lib/supabase';

const TOKEN_KEY = 'push:token';

export type PushStatus = 'granted' | 'denied' | 'undetermined' | 'unavailable';

/** Situação da permissão neste aparelho (sem pedir nada). */
export async function pushPermission(): Promise<PushStatus> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'unavailable';
  }
}

/**
 * Pede a permissão (se ainda não foi pedida), pega o token do Expo Push e registra o aparelho.
 * `channelName` é o nome do canal no Android (vem da tradução).
 */
export async function registerForPush(channelName: string): Promise<'granted' | 'denied' | 'unavailable'> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: channelName,
        // A regra do ESLint não enxerga o reexport deste enum (o TypeScript enxerga).
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return 'unavailable';
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc('register_device', { p_token: token, p_platform: Platform.OS });
    if (error) return 'unavailable';
    await kv.set(TOKEN_KEY, token);
    return 'granted';
  } catch {
    // Simulador do iPhone, sem Google Play no Android, sem internet: tenta de novo na próxima abertura.
    return 'unavailable';
  }
}

/** Ao sair da conta: este aparelho deixa de receber os avisos dela. */
export async function unregisterPush(): Promise<void> {
  const token = await kv.get(TOKEN_KEY);
  if (!token) return;
  await supabase.rpc('unregister_device', { p_token: token });
  await kv.remove(TOKEN_KEY);
}
