import { supabase } from '@/lib/supabase';

import { acceptInvite, createSpace, mapInviteError, updateCouple, updateProfile } from './couple-api';

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
const rpc = supabase.rpc as unknown as jest.Mock;
const from = supabase.from as unknown as jest.Mock;

beforeEach(() => rpc.mockReset());

test('server error codes map to InviteError', () => {
  expect(mapInviteError('invite_used')).toBe('invite_used');
  expect(mapInviteError('invite_revoked')).toBe('invite_revoked');
  expect(mapInviteError('too_many_attempts')).toBe('too_many_attempts');
  expect(mapInviteError('algo_novo')).toBe('unknown');
  expect(mapInviteError(undefined)).toBe('unknown');
});

test('acceptInvite sends the normalized code and returns the partner name', async () => {
  rpc.mockResolvedValue({ data: { ok: true, couple_id: 'c1', partner_name: 'Ana' }, error: null });
  await expect(acceptInvite(' xk7-m2q ')).resolves.toEqual({ ok: true, value: { coupleId: 'c1', partnerName: 'Ana' } });
  expect(rpc).toHaveBeenCalledWith('accept_invite', { p_code: 'XK7M2Q' });
});

test('acceptInvite maps refusals and network failures', async () => {
  rpc.mockResolvedValueOnce({ data: { ok: false, error: 'invite_expired' }, error: null });
  await expect(acceptInvite('XK7M2Q')).resolves.toEqual({ ok: false, error: 'invite_expired' });

  rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed', code: '' } });
  await expect(acceptInvite('XK7M2Q')).resolves.toEqual({ ok: false, error: 'offline' });

  rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(acceptInvite('XK7M2Q')).resolves.toEqual({ ok: false, error: 'offline' });
});

test('createSpace maps invalid_date from the server', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'invalid_date', code: 'P0001' } });
  await expect(createSpace('2030-01-01', 'America/Sao_Paulo')).resolves.toEqual({ ok: false, error: 'invalid_date' });
  rpc.mockResolvedValueOnce({ data: 'c1', error: null });
  await expect(createSpace('2020-01-01', 'America/Sao_Paulo')).resolves.toEqual({ ok: true, value: 'c1' });
  expect(rpc).toHaveBeenLastCalledWith('create_space', { p_started_on: '2020-01-01', p_timezone: 'America/Sao_Paulo' });
});

test('Modo à distância: horário do dia vai para o perfil e a chave para o casal', async () => {
  const eq = jest.fn(async () => ({ error: null }));
  const update = jest.fn(() => ({ eq }));
  from.mockReturnValue({ update });
  await expect(updateProfile('u1', { awakeFrom: '07:30', awakeUntil: '00:30' })).resolves.toEqual({ ok: true, value: undefined });
  expect(from).toHaveBeenLastCalledWith('profiles');
  expect(update).toHaveBeenLastCalledWith({ awake_from: '07:30', awake_until: '00:30' });
  await updateCouple('c1', { distanceMode: true });
  expect(from).toHaveBeenLastCalledWith('couples');
  expect(update).toHaveBeenLastCalledWith({ distance_mode: true });
});
