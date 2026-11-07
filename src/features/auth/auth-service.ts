import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

import { onlyDigits } from '@/lib/digits';
import { isNetworkError } from '@/lib/network-errors';
import { err, ok, type Result } from '@/lib/result';
import { supabase } from '@/lib/supabase';

export type AuthError = 'invalid_code' | 'expired_code' | 'rate_limited' | 'offline' | 'cancelled' | 'unknown';

/** Validade do código enviado por e-mail (igual à configuração do Auth). */
export const CODE_TTL_MS = 10 * 60 * 1000;
/** Espera mínima para reenviar o código (igual a max_frequency do Auth). */
export const RESEND_WAIT_S = 60;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));
}

export function sanitizeCode(code: string): string {
  return onlyDigits(code, 6);
}

/**
 * Traduz o erro do Auth para o que a tela precisa dizer. O Auth responde "otp_expired" tanto
 * para código errado quanto vencido; quem decide é o tempo desde o envio.
 */
export function mapAuthError(error: unknown, sentAt?: number | null): AuthError {
  if (isNetworkError(error)) return 'offline';
  const e = (error ?? {}) as { status?: number; code?: string };
  if (e.status === 429 || e.code?.startsWith('over_')) return 'rate_limited';
  if (e.code === 'otp_expired') {
    return sentAt && Date.now() - sentAt > CODE_TTL_MS ? 'expired_code' : 'invalid_code';
  }
  return 'unknown';
}

/** Envia o código de 6 dígitos. Cria a conta na primeira vez, com idioma e fuso do aparelho. */
export async function sendCode(email: string, locale: string, timezone: string): Promise<Result<void, AuthError>> {
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizeEmail(email),
      options: { shouldCreateUser: true, data: { locale, timezone } },
    });
    return error ? err(mapAuthError(error)) : ok(undefined);
  } catch (e) {
    return err(mapAuthError(e));
  }
}

export async function verifyCode(email: string, code: string, sentAt?: number | null): Promise<Result<void, AuthError>> {
  try {
    const { error } = await supabase.auth.verifyOtp({
      email: normalizeEmail(email),
      token: sanitizeCode(code),
      type: 'email',
    });
    return error ? err(mapAuthError(error, sentAt)) : ok(undefined);
  } catch (e) {
    return err(mapAuthError(e, sentAt));
  }
}

async function appleCredential(): Promise<Result<{ token: string; nonce: string; fullName?: string }, AuthError>> {
  try {
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) return err('unknown');
    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
    return ok({ token: credential.identityToken, nonce: rawNonce, fullName: fullName || undefined });
  } catch (e) {
    const code = (e as { code?: string }).code;
    return err(code === 'ERR_REQUEST_CANCELED' ? 'cancelled' : mapAuthError(e));
  }
}

/** Entrar com Apple (iPhone). Devolve o nome quando a Apple o informa (só na primeira vez). */
export async function signInWithApple(): Promise<Result<{ fullName?: string }, AuthError>> {
  const credential = await appleCredential();
  if (!credential.ok) return credential;
  try {
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.value.token,
      nonce: credential.value.nonce,
    });
    return error ? err(mapAuthError(error)) : ok({ fullName: credential.value.fullName });
  } catch (e) {
    return err(mapAuthError(e));
  }
}

/** Vincula a conta Apple à conta atual ("Como você entra"). */
export async function linkApple(): Promise<Result<void, AuthError>> {
  const credential = await appleCredential();
  if (!credential.ok) return credential;
  try {
    const { error } = await supabase.auth.linkIdentity({
      provider: 'apple',
      token: credential.value.token,
      nonce: credential.value.nonce,
    });
    return error ? err(mapAuthError(error)) : ok(undefined);
  } catch (e) {
    return err(mapAuthError(e));
  }
}

/** Pede a troca de e-mail: um código vai para o e-mail novo e outro para o atual. */
export async function startEmailChange(newEmail: string): Promise<Result<void, AuthError>> {
  try {
    const { error } = await supabase.auth.updateUser({ email: normalizeEmail(newEmail) });
    return error ? err(mapAuthError(error)) : ok(undefined);
  } catch (e) {
    return err(mapAuthError(e));
  }
}

/**
 * Confirma um dos códigos da troca de e-mail (o do e-mail novo ou o do atual).
 * Devolve o e-mail da conta depois da confirmação: a troca terminou quando ele já é o novo.
 */
export async function confirmEmailChange(
  email: string,
  code: string,
  sentAt?: number | null,
): Promise<Result<{ accountEmail: string | null }, AuthError>> {
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalizeEmail(email),
      token: sanitizeCode(code),
      type: 'email_change',
    });
    if (error) return err(mapAuthError(error, sentAt));
    return ok({ accountEmail: data.user?.email ?? null });
  } catch (e) {
    return err(mapAuthError(e, sentAt));
  }
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
