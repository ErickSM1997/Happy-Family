import { useQuery } from '@tanstack/react-query';

import { kv } from '@/lib/kv';
import { isNetworkError } from '@/lib/network-errors';
import { supabase } from '@/lib/supabase';

export type Pronoun = 'she' | 'he' | 'they' | 'none';
export type Slot = 1 | 2;

export type Profile = {
  id: string;
  name: string | null;
  photoPath: string | null;
  pronoun: Pronoun | null;
  birthday: string | null;
  locale: string;
  timezone: string;
  /** Horário em que costuma estar acordado (HH:MM), usado no Modo à distância. */
  awakeFrom: string;
  awakeUntil: string;
};

export const DEFAULT_AWAKE = { from: '08:00', until: '23:00' } as const;

export type Partner = Omit<Profile, 'locale'> & { slot: Slot };

export type Couple = {
  id: string;
  startedOn: string;
  timezone: string;
  mySlot: Slot;
  premium: boolean;
  /** Modo à distância ligado para o casal. */
  distanceMode: boolean;
  /** Primeiro dia do espaço do casal, no fuso do casal (a pergunta do dia conta a partir dele). Nulo em cache antigo. */
  createdOn: string | null;
};

/** Tudo o que o app precisa para decidir a tela e mostrar o casal (get_bootstrap no servidor). */
export type Bootstrap = {
  userId: string;
  profile: Profile;
  consent: { needed: boolean; termsVersion: string; privacyVersion: string };
  couple: Couple | null;
  partner: Partner | null;
  invite: { code: string; expiresAt: string } | null;
};

type RawProfile = {
  id: string;
  name: string | null;
  photo_path: string | null;
  pronoun: Pronoun | null;
  birthday: string | null;
  locale?: string;
  timezone: string;
  slot?: Slot;
  awake_from?: string;
  awake_until?: string;
};

type RawBootstrap = {
  user_id: string;
  profile: RawProfile;
  consent: { needed: boolean; terms_version: string; privacy_version: string };
  couple: {
    id: string;
    started_on: string;
    timezone: string;
    my_slot: Slot;
    premium: boolean;
    distance_mode?: boolean;
    created_on?: string;
  } | null;
  partner: RawProfile | null;
  invite: { code: string; expires_at: string } | null;
};

export function parseBootstrap(raw: RawBootstrap): Bootstrap {
  const person = (p: RawProfile) => ({
    id: p.id,
    name: p.name,
    photoPath: p.photo_path,
    pronoun: p.pronoun,
    birthday: p.birthday,
    timezone: p.timezone,
    awakeFrom: p.awake_from ?? DEFAULT_AWAKE.from,
    awakeUntil: p.awake_until ?? DEFAULT_AWAKE.until,
  });
  return {
    userId: raw.user_id,
    profile: { ...person(raw.profile), locale: raw.profile.locale ?? 'pt-BR' },
    consent: {
      needed: raw.consent.needed,
      termsVersion: raw.consent.terms_version,
      privacyVersion: raw.consent.privacy_version,
    },
    couple: raw.couple
      ? {
          id: raw.couple.id,
          startedOn: raw.couple.started_on,
          timezone: raw.couple.timezone,
          mySlot: raw.couple.my_slot,
          premium: raw.couple.premium,
          distanceMode: raw.couple.distance_mode ?? false,
          createdOn: raw.couple.created_on ?? null,
        }
      : null,
    partner: raw.partner ? { ...person(raw.partner), slot: raw.partner.slot ?? (raw.couple?.my_slot === 1 ? 2 : 1) } : null,
    invite: raw.invite ? { code: raw.invite.code, expiresAt: raw.invite.expires_at } : null,
  };
}

export async function fetchBootstrap(): Promise<Bootstrap> {
  const { data, error } = await supabase.rpc('get_bootstrap');
  if (error) throw error;
  return parseBootstrap(data as RawBootstrap);
}

export const bootstrapCacheKey = (userId: string) => `bootstrap:${userId}`;

/**
 * Busca o bootstrap e guarda uma cópia no aparelho. Sem internet, usa a cópia: o app abre offline
 * (o resto dos dados já está no banco local do PowerSync). Recusa do servidor nunca usa a cópia.
 */
export async function fetchBootstrapCached(userId: string): Promise<Bootstrap> {
  try {
    const fresh = await fetchBootstrap();
    await kv.set(bootstrapCacheKey(userId), JSON.stringify(fresh));
    return fresh;
  } catch (error) {
    if (isNetworkError(error)) {
      const cached = await kv.get(bootstrapCacheKey(userId));
      if (cached) return JSON.parse(cached) as Bootstrap;
    }
    throw error;
  }
}

export function forgetBootstrapCache(userId: string): Promise<void> {
  return kv.remove(bootstrapCacheKey(userId));
}

/** Chave por pessoa: trocar de conta nunca mostra o cache da conta anterior. */
export const bootstrapKey = (userId: string | null | undefined) => ['bootstrap', userId ?? 'anon'] as const;

export function useBootstrap(userId: string | null | undefined) {
  return useQuery({
    queryKey: bootstrapKey(userId),
    queryFn: () => fetchBootstrapCached(userId as string),
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}
