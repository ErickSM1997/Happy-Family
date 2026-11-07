// Chaves da réplica local. Valem só nesta máquina, como as chaves de demonstração da CLI do Supabase.
import { Buffer } from 'node:buffer';
import { createHmac } from 'node:crypto';

export const JWT_SECRET = 'replica-local-segredo-jwt-com-pelo-menos-32-caracteres';

const b64url = (input) => Buffer.from(input).toString('base64url');

export function signJwt(payload, secret = JWT_SECRET) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

const ISSUED_AT = 1767225600; // 2026-01-01
const EXPIRES_AT = ISSUED_AT + 10 * 365 * 24 * 3600;

export function localKeys() {
  return {
    jwtSecret: JWT_SECRET,
    anonKey: signJwt({ iss: 'supabase-local', role: 'anon', iat: ISSUED_AT, exp: EXPIRES_AT }),
    serviceKey: signJwt({ iss: 'supabase-local', role: 'service_role', iat: ISSUED_AT, exp: EXPIRES_AT }),
  };
}

export const DB_PASSWORDS = {
  authenticator: 'authenticator-local',
  supabase_auth_admin: 'auth-local',
};
