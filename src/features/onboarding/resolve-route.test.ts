import type { Bootstrap } from '@/features/couple/bootstrap';

import { resolveOnboardingRoute, shouldForgetPendingInvite } from './resolve-route';

const base: Bootstrap = {
  userId: 'u1',
  profile: { id: 'u1', name: 'Ana', photoPath: null, pronoun: null, birthday: null, locale: 'pt-BR', timezone: 'America/Sao_Paulo', awakeFrom: '08:00', awakeUntil: '23:00' },
  consent: { needed: false, termsVersion: '2026-11-07', privacyVersion: '2026-11-07' },
  couple: { id: 'c1', startedOn: '2021-03-14', timezone: 'America/Sao_Paulo', mySlot: 1, premium: false, distanceMode: false, createdOn: null },
  partner: { id: 'u2', name: 'Bruno', photoPath: null, pronoun: null, birthday: null, timezone: 'America/Sao_Paulo', slot: 2, awakeFrom: '08:00', awakeUntil: '23:00' },
  invite: null,
};

const route = (bootstrap: Bootstrap | null, opts: { hasSession?: boolean; pendingInvite?: { code: string | null } | null } = {}) =>
  resolveOnboardingRoute({ hasSession: opts.hasSession ?? true, bootstrap, pendingInvite: opts.pendingInvite ?? null });

test('resolveOnboardingRoute sends each state to the right screen', () => {
  expect(route(null, { hasSession: false })).toBe('/welcome');
  expect(route({ ...base, consent: { ...base.consent, needed: true } })).toBe('/consent');
  expect(route({ ...base, profile: { ...base.profile, name: null } })).toBe('/profile');
  expect(route({ ...base, couple: null, partner: null }, { pendingInvite: { code: 'XK7M2Q' } })).toBe('/join');
  expect(route({ ...base, couple: null, partner: null }, { pendingInvite: { code: null } })).toBe('/join');
  expect(route({ ...base, couple: null, partner: null })).toBe('/space');
  expect(route(base)).toBe('/home');
});

test('an invite remembered by someone already paired is forgotten', () => {
  expect(shouldForgetPendingInvite(base, { code: 'XK7M2Q' })).toBe(true);
  expect(shouldForgetPendingInvite({ ...base, partner: null }, { code: 'XK7M2Q' })).toBe(false);
  expect(shouldForgetPendingInvite(base, null)).toBe(false);
});

test('a solo person who opens an invite link goes to join; a paired one stays home', () => {
  expect(route({ ...base, partner: null }, { pendingInvite: { code: 'XK7M2Q' } })).toBe('/join');
  expect(route(base, { pendingInvite: { code: 'XK7M2Q' } })).toBe('/home');
});
