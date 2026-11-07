/** Endereços públicos do app (definidos por variáveis EXPO_PUBLIC_*). */
const inviteBaseUrl = (process.env.EXPO_PUBLIC_INVITE_BASE_URL ?? 'http://localhost:8081').replace(/\/+$/, '');

export const config = {
  /** Base do link de convite: <base>/c/<código>. */
  inviteBaseUrl,
  termsUrl: `${inviteBaseUrl}/termos/`,
  privacyUrl: `${inviteBaseUrl}/privacidade/`,
} as const;
