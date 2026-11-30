import { supabase } from '@/lib/supabase';
import { kv } from '@/lib/kv';

import { fetchBootstrapCached, parseBootstrap } from './bootstrap';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));
jest.mock('@/lib/kv', () => {
  const store = new Map<string, string>();
  return {
    kv: {
      get: jest.fn(async (k: string) => store.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => void store.set(k, v)),
      remove: jest.fn(async (k: string) => void store.delete(k)),
      _store: store,
    },
  };
});

const rpc = supabase.rpc as unknown as jest.Mock;
const store = (kv as unknown as { _store: Map<string, string> })._store;

const raw = {
  user_id: 'u1',
  profile: {
    id: 'u1',
    name: 'Ana',
    photo_path: null,
    pronoun: 'she' as const,
    birthday: '1994-05-02',
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
    awake_from: '07:30',
    awake_until: '23:00',
  },
  consent: { needed: false, terms_version: 'v', privacy_version: 'v' },
  couple: {
    id: 'c1',
    started_on: '2021-03-14',
    timezone: 'America/Sao_Paulo',
    my_slot: 1 as const,
    premium: false,
    distance_mode: true,
    created_on: '2026-11-01',
  },
  partner: {
    id: 'u2',
    name: 'Bruno',
    photo_path: null,
    pronoun: 'he' as const,
    birthday: null,
    timezone: 'Europe/Lisbon',
    slot: 2 as const,
    awake_from: '06:00',
    awake_until: '22:00',
  },
  invite: null,
};

test('parseBootstrap traz horários acordados e modo à distância', () => {
  const boot = parseBootstrap(raw);
  expect(boot.profile).toEqual(expect.objectContaining({ awakeFrom: '07:30', awakeUntil: '23:00' }));
  expect(boot.partner).toEqual(expect.objectContaining({ awakeFrom: '06:00', awakeUntil: '22:00', timezone: 'Europe/Lisbon' }));
  expect(boot.couple?.distanceMode).toBe(true);
  expect(boot.couple?.createdOn).toBe('2026-11-01');
});

test('parseBootstrap usa 08:00–23:00 e modo desligado quando o servidor ainda não manda', () => {
  const { awake_from: _f, awake_until: _u, ...profile } = raw.profile;
  const { distance_mode: _d, created_on: _c, ...couple } = raw.couple;
  const boot = parseBootstrap({ ...raw, profile, couple, partner: null });
  expect(boot.profile).toEqual(expect.objectContaining({ awakeFrom: '08:00', awakeUntil: '23:00' }));
  expect(boot.couple?.distanceMode).toBe(false);
  expect(boot.couple?.createdOn).toBeNull();
});

test('bootstrap em cache abre o app offline', async () => {
  store.clear();
  rpc.mockResolvedValueOnce({ data: raw, error: null });
  const online = await fetchBootstrapCached('u1');
  expect(online.couple?.id).toBe('c1');
  expect(store.has('bootstrap:u1')).toBe(true);

  rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed' } });
  const offline = await fetchBootstrapCached('u1');
  expect(offline).toEqual(online);
});

test('sem internet e sem cache, o erro aparece', async () => {
  store.clear();
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed' } });
  await expect(fetchBootstrapCached('u1')).rejects.toEqual(expect.objectContaining({ message: 'TypeError: Network request failed' }));
});

test('recusa do servidor não usa o cache', async () => {
  store.clear();
  store.set('bootstrap:u1', JSON.stringify(parseBootstrap(raw)));
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'not_authenticated', code: 'P0001' } });
  await expect(fetchBootstrapCached('u1')).rejects.toEqual(expect.objectContaining({ message: 'not_authenticated' }));
});
