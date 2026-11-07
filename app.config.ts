import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuração do app. O nome provisório fica aqui e em
 * src/locales/pt-BR/common.json (appName): trocar o nome é editar esses dois lugares.
 */
const APP_NAME = '[NOME DO APP]';

/** Endereço público do link de convite (ex.: https://convite.seudominio.com.br). */
const inviteBaseUrl = process.env.EXPO_PUBLIC_INVITE_BASE_URL ?? 'http://localhost:8081';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'app-casal',
  version: '0.1.0',
  orientation: 'portrait',
  scheme: 'appcasal',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.appcasal.app',
    supportsTablet: false,
    usesAppleSignIn: true,
  },
  android: {
    package: 'com.appcasal.app',
    predictiveBackGestureEnabled: false,
  },
  web: {
    output: 'single',
    bundler: 'metro',
  },
  plugins: ['expo-router', ['expo-splash-screen', { backgroundColor: '#17110E' }]],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    inviteBaseUrl,
  },
});
