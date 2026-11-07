import { isValidEmail, mapAuthError, normalizeEmail, sanitizeCode } from './auth-service';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

test('normalizeEmail trims and lowercases', () => {
  expect(normalizeEmail('  Ana.Souza@Exemplo.COM ')).toBe('ana.souza@exemplo.com');
});

test('isValidEmail accepts real addresses and rejects incomplete ones', () => {
  expect(isValidEmail(' Ana@Exemplo.com.br ')).toBe(true);
  expect(isValidEmail('ana@exemplo')).toBe(false);
  expect(isValidEmail('ana exemplo.com')).toBe(false);
  expect(isValidEmail('')).toBe(false);
});

test('sanitizeCode keeps 6 digits from "12 34-56"', () => {
  expect(sanitizeCode('12 34-56')).toBe('123456');
  expect(sanitizeCode('Seu código: 987654321')).toBe('987654');
});

test('network failure maps to offline', () => {
  expect(mapAuthError(new TypeError('Network request failed'))).toBe('offline');
  expect(mapAuthError({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' })).toBe('offline');
});

test('server auth errors map to friendly codes', () => {
  expect(mapAuthError({ name: 'AuthApiError', status: 429, code: 'over_email_send_rate_limit', message: 'x' })).toBe(
    'rate_limited',
  );
  const sentAt = Date.now() - 60_000;
  expect(mapAuthError({ name: 'AuthApiError', status: 403, code: 'otp_expired', message: 'x' }, sentAt)).toBe(
    'invalid_code',
  );
  const oldSentAt = Date.now() - 11 * 60_000;
  expect(mapAuthError({ name: 'AuthApiError', status: 403, code: 'otp_expired', message: 'x' }, oldSentAt)).toBe(
    'expired_code',
  );
  expect(mapAuthError({ name: 'AuthApiError', status: 500, message: 'boom' })).toBe('unknown');
});
