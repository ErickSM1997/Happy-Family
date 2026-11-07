import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { AppState, Platform } from 'react-native';

/** true enquanto há conexão. Sem informação ainda, considera conectado. */
export function useOnline(): boolean {
  const state = Network.useNetworkState();
  if (state.isInternetReachable === false) return false;
  if (state.isConnected === false) return false;
  return true;
}

let wired = false;

/** Liga o React Query à conexão e ao app em primeiro plano (no celular). */
export function wireQueryToDevice(): void {
  if (wired) return;
  wired = true;
  onlineManager.setEventListener((setOnline) => {
    const subscription = Network.addNetworkStateListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    return () => subscription.remove();
  });
  if (Platform.OS !== 'web') {
    focusManager.setEventListener((handleFocus) => {
      const subscription = AppState.addEventListener('change', (status) => handleFocus(status === 'active'));
      return () => subscription.remove();
    });
  }
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000 },
      mutations: { retry: 0 },
    },
  });
}
