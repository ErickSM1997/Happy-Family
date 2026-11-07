/** Endereços públicos do app (definidos por variáveis EXPO_PUBLIC_*). */
const inviteBaseUrl = (process.env.EXPO_PUBLIC_INVITE_BASE_URL ?? 'http://localhost:8081').replace(/\/+$/, '');

export const config = {
  /** Serviço do PowerSync (sincronização). */
  powersyncUrl: (process.env.EXPO_PUBLIC_POWERSYNC_URL ?? 'http://127.0.0.1:8090').replace(/\/+$/, ''),
  /** Base do link de convite: <base>/c/<código>. */
  inviteBaseUrl,
  termsUrl: `${inviteBaseUrl}/termos/`,
  privacyUrl: `${inviteBaseUrl}/privacidade/`,
} as const;
