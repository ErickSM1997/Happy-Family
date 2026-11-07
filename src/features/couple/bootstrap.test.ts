import { parseBootstrap } from './bootstrap';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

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
});

test('parseBootstrap usa 08:00–23:00 e modo desligado quando o servidor ainda não manda', () => {
  const { awake_from: _f, awake_until: _u, ...profile } = raw.profile;
  const { distance_mode: _d, ...couple } = raw.couple;
  const boot = parseBootstrap({ ...raw, profile, couple, partner: null });
  expect(boot.profile).toEqual(expect.objectContaining({ awakeFrom: '08:00', awakeUntil: '23:00' }));
  expect(boot.couple?.distanceMode).toBe(false);
});
