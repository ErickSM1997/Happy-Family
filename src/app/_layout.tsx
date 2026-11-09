import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSession, SessionProvider } from '@/features/auth/session';
import { useBootstrap } from '@/features/couple/bootstrap';
import { updateProfile } from '@/features/couple/couple-api';
import { deviceTimeZone } from '@/features/couple/days';
import { PendingInviteProvider, usePendingInvite } from '@/features/onboarding/pending-invite';
import { appFonts, ThemeProvider, ToastProvider, useTheme } from '@/design';
import { availableLanguages, i18next, initI18n, setLanguage } from '@/lib/i18n';
import { createQueryClient, wireQueryToDevice } from '@/lib/network';
import { pushPermission, registerForPush } from '@/lib/notifications/register';
import { configureForegroundNotifications, useNotificationRouting } from '@/lib/notifications/routing';
import { PowerSyncGate } from '@/lib/powersync/PowerSyncGate';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
wireQueryToDevice();
const queryClient = createQueryClient();

export const unstable_settings = { anchor: 'index' };

/**
 * Três áreas protegidas: entrar (sem sessão), onboarding (com sessão) e o app em si
 * (com consentimento, nome e espaço). Mudou o estado, o roteador leva para o lugar certo.
 */
configureForegroundNotifications();

function RootNavigator() {
  const { colors, scheme } = useTheme();
  const { session, loading } = useSession();
  const { loaded: inviteLoaded } = usePendingInvite();
  const bootstrap = useBootstrap(session?.user.id);
  const data = bootstrap.data;

  const signedIn = Boolean(session);
  const onboarded = Boolean(signedIn && data && !data.consent.needed && data.profile.name && data.couple);

  // Idioma escolhido no perfil e fuso atual do aparelho (usado pelo modo à distância).
  useEffect(() => {
    if (!data) return;
    if (data.profile.locale !== i18next.language && availableLanguages().includes(data.profile.locale)) {
      setLanguage(data.profile.locale);
    }
    const tz = deviceTimeZone();
    if (data.profile.timezone !== tz) updateProfile(data.userId, { timezone: tz });
  }, [data]);

  // Avisos: tocar abre a tela certa; com permissão já dada, renova o registro deste aparelho.
  useNotificationRouting(onboarded);
  useEffect(() => {
    if (!onboarded) return;
    pushPermission()
      .then((status) => (status === 'granted' ? registerForPush(i18next.t('notifications:channel')) : null))
      .catch(() => undefined);
  }, [onboarded]);

  const ready = !loading && inviteLoaded;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (!ready) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <NavigationThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, background: colors.bg, card: colors.surface, text: colors.text, primary: colors.accentInk },
      }}
    >
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <PowerSyncGate userId={session?.user.id ?? null} active={onboarded}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="c/[code]" />
          <Stack.Screen name="dev-gallery" />
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(onboarding)" />
          </Stack.Protected>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
        </Stack>
      </PowerSyncGate>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    initI18n().finally(() => setI18nReady(true));
  }, []);

  if (!(fontsLoaded || fontError) || !i18nReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <SessionProvider>
                <PendingInviteProvider>
                  <RootNavigator />
                </PendingInviteProvider>
              </SessionProvider>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
