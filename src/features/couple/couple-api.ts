import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { isNetworkError } from '@/lib/network-errors';
import { err, ok, type Result } from '@/lib/result';
import { supabase } from '@/lib/supabase';

import type { Pronoun } from './bootstrap';
import { normalizeInviteCode } from './invite-code';

export type InviteError =
  | 'invite_not_found'
  | 'invite_expired'
  | 'invite_used'
  | 'invite_revoked'
  | 'own_invite'
  | 'already_paired'
  | 'couple_full'
  | 'too_many_attempts'
  | 'consent_required'
  | 'no_space'
  | 'offline'
  | 'unknown';

export type SpaceError = 'invalid_date' | 'consent_required' | 'offline' | 'unknown';
export type SaveError = 'invalid_date' | 'offline' | 'unknown';

const INVITE_ERRORS = new Set<InviteError>([
  'invite_not_found',
  'invite_expired',
  'invite_used',
  'invite_revoked',
  'own_invite',
  'already_paired',
  'couple_full',
  'too_many_attempts',
  'consent_required',
  'no_space',
]);

export function mapInviteError(code: string | null | undefined): InviteError {
  return code && INVITE_ERRORS.has(code as InviteError) ? (code as InviteError) : 'unknown';
}

type ServerError = { message?: string } | null | undefined;

function fromServer<E extends string>(error: ServerError, known: readonly E[]): E | 'offline' | 'unknown' {
  if (isNetworkError(error)) return 'offline';
  const code = error?.message as E | undefined;
  return code && known.includes(code) ? code : 'unknown';
}

function fromThrown(error: unknown): 'offline' | 'unknown' {
  return isNetworkError(error) ? 'offline' : 'unknown';
}

export async function acceptConsent(
  termsVersion: string,
  privacyVersion: string,
): Promise<Result<void, 'consent_required' | 'offline' | 'unknown'>> {
  try {
    const { error } = await supabase.rpc('accept_consent', {
      p_terms_version: termsVersion,
      p_privacy_version: privacyVersion,
      p_age_confirmed: true,
    });
    return error ? err(fromServer(error, ['consent_required'] as const)) : ok(undefined);
  } catch (e) {
    return err(fromThrown(e));
  }
}

export async function createSpace(startedOn: string, timezone: string): Promise<Result<string, SpaceError>> {
  try {
    const { data, error } = await supabase.rpc('create_space', { p_started_on: startedOn, p_timezone: timezone });
    if (error) return err(fromServer(error, ['invalid_date', 'consent_required'] as const));
    return ok(data as string);
  } catch (e) {
    return err(fromThrown(e));
  }
}

export async function createInvite(): Promise<Result<{ code: string; expiresAt: string }, InviteError>> {
  try {
    const { data, error } = await supabase.rpc('create_invite');
    if (error) return err(isNetworkError(error) ? 'offline' : mapInviteError(error.message));
    const invite = data as { code: string; expires_at: string };
    return ok({ code: invite.code, expiresAt: invite.expires_at });
  } catch (e) {
    return err(fromThrown(e));
  }
}

type AcceptResponse = { ok: true; couple_id: string; partner_name: string | null } | { ok: false; error: string };

export async function acceptInvite(code: string): Promise<Result<{ coupleId: string; partnerName: string | null }, InviteError>> {
  try {
    const { data, error } = await supabase.rpc('accept_invite', { p_code: normalizeInviteCode(code) });
    if (error) return err(isNetworkError(error) ? 'offline' : mapInviteError(error.message));
    const response = data as AcceptResponse;
    if (response.ok) return ok({ coupleId: response.couple_id, partnerName: response.partner_name });
    return err(mapInviteError(response.error));
  } catch (e) {
    return err(fromThrown(e));
  }
}

export type ProfilePatch = {
  name?: string;
  photoPath?: string | null;
  pronoun?: Pronoun | null;
  birthday?: string | null;
  locale?: string;
  timezone?: string;
  /** "HH:MM" — horário do dia (Modo à distância). */
  awakeFrom?: string;
  awakeUntil?: string;
};

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<Result<void, SaveError>> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.photoPath !== undefined) row.photo_path = patch.photoPath;
  if (patch.pronoun !== undefined) row.pronoun = patch.pronoun;
  if (patch.birthday !== undefined) row.birthday = patch.birthday;
  if (patch.locale !== undefined) row.locale = patch.locale;
  if (patch.timezone !== undefined) row.timezone = patch.timezone;
  if (patch.awakeFrom !== undefined) row.awake_from = patch.awakeFrom;
  if (patch.awakeUntil !== undefined) row.awake_until = patch.awakeUntil;
  try {
    const { error } = await supabase.from('profiles').update(row).eq('id', userId);
    return error ? err(fromServer(error, ['invalid_date'] as const)) : ok(undefined);
  } catch (e) {
    return err(fromThrown(e));
  }
}

export async function updateCouple(
  coupleId: string,
  patch: { startedOn?: string; timezone?: string; distanceMode?: boolean },
): Promise<Result<void, SaveError>> {
  const row: Record<string, unknown> = {};
  if (patch.startedOn !== undefined) row.started_on = patch.startedOn;
  if (patch.timezone !== undefined) row.timezone = patch.timezone;
  if (patch.distanceMode !== undefined) row.distance_mode = patch.distanceMode;
  try {
    const { error } = await supabase.from('couples').update(row).eq('id', coupleId);
    return error ? err(fromServer(error, ['invalid_date'] as const)) : ok(undefined);
  } catch (e) {
    return err(fromThrown(e));
  }
}

export const AVATAR_BUCKET = 'avatars';

/** Reduz a foto para 512 px, envia para a pasta da pessoa no armazenamento privado e devolve o caminho. */
export async function uploadAvatar(userId: string, uri: string): Promise<Result<string, 'offline' | 'unknown'>> {
  try {
    const context = ImageManipulator.manipulate(uri);
    context.resize({ width: 512, height: null });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    const body = await (await fetch(saved.uri)).arrayBuffer();
    const path = `${userId}/avatar-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, body, {
      contentType: 'image/jpeg',
      upsert: false,
    });
    return error ? err(fromThrown(error)) : ok(path);
  } catch (e) {
    return err(fromThrown(e));
  }
}

/** Link temporário para mostrar uma foto do armazenamento privado. */
export async function signedPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}
