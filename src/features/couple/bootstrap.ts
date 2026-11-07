import { useQuery } from '@tanstack/react-query';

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
};

export type Partner = Omit<Profile, 'locale'> & { slot: Slot };

export type Couple = {
  id: string;
  startedOn: string;
  timezone: string;
  mySlot: Slot;
  premium: boolean;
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
};

type RawBootstrap = {
  user_id: string;
  profile: RawProfile;
  consent: { needed: boolean; terms_version: string; privacy_version: string };
  couple: { id: string; started_on: string; timezone: string; my_slot: Slot; premium: boolean } | null;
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

/** Chave por pessoa: trocar de conta nunca mostra o cache da conta anterior. */
export const bootstrapKey = (userId: string | null | undefined) => ['bootstrap', userId ?? 'anon'] as const;

export function useBootstrap(userId: string | null | undefined) {
  return useQuery({
    queryKey: bootstrapKey(userId),
    queryFn: fetchBootstrap,
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}
