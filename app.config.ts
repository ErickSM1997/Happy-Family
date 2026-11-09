import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuração do app. O nome provisório fica aqui e em
 * src/locales/pt-BR/common.json (appName): trocar o nome é editar esses dois lugares.
 */
const APP_NAME = '[NOME DO APP]';

/** Endereço público do link de convite (ex.: https://convite.seudominio.com.br). */
const inviteBaseUrl = process.env.EXPO_PUBLIC_INVITE_BASE_URL ?? 'http://localhost:8081';

/** Domínio do convite para universal links (iOS) e app links (Android); localhost não entra. */
const inviteHost = (() => {
  try {
    const url = new URL(inviteBaseUrl);
    return url.protocol === 'https:' ? url.host : null;
  } catch {
    return null;
  }
})();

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
    associatedDomains: inviteHost ? [`applinks:${inviteHost}`] : [],
  },
  android: {
    package: 'com.appcasal.app',
    predictiveBackGestureEnabled: false,
    intentFilters: inviteHost
      ? [
          {
            action: 'VIEW',
            autoVerify: true,
            data: [{ scheme: 'https', host: inviteHost, pathPrefix: '/c/' }],
            category: ['BROWSABLE', 'DEFAULT'],
          },
        ]
      : [],
  },
  web: {
    output: 'single',
    bundler: 'metro',
  },
  plugins: [
    // Web: um pacote só (a versão web serve aos testes de ponta a ponta, inclusive offline).
    ['expo-router', { asyncRoutes: { web: false } }],
    ['expo-splash-screen', { backgroundColor: '#17110E' }],
    ['expo-notifications', { color: '#F27B5E' }],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    inviteBaseUrl,
    // Projeto no EAS (avisos pelo Expo Push): `eas init` mostra o id; guarde em EAS_PROJECT_ID.
    ...(process.env.EAS_PROJECT_ID ? { eas: { projectId: process.env.EAS_PROJECT_ID } } : {}),
  },
});
