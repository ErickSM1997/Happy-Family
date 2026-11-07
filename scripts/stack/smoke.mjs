// Confere a réplica local de ponta a ponta: saúde dos serviços, envio do código
// por e-mail, verificação do código e uma chamada à API com a sessão criada.
import { readFileSync } from 'node:fs';

import { paths } from './paths.mjs';

const env = JSON.parse(readFileSync(paths.envFile, 'utf8'));
const email = `smoke.${Date.now().toString(36)}@exemplo.com`;
const headers = { apikey: env.anonKey, 'content-type': 'application/json' };

function check(label, condition, detail = '') {
  if (!condition) {
    console.error(`✖ ${label} ${detail}`);
    process.exit(1);
  }
  console.log(`✔ ${label}`);
}

const authHealth = await fetch(`${env.url}/auth/v1/health`);
check('Auth responde', authHealth.ok);

const rest = await fetch(`${env.url}/rest/v1/`, { headers });
check('PostgREST responde com a chave', rest.ok);

const noKey = await fetch(`${env.url}/rest/v1/`);
check('API recusa pedido sem chave', noKey.status === 401);

const otp = await fetch(`${env.url}/auth/v1/otp`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ email, create_user: true }),
});
check('código enviado', otp.ok, await otp.text());

let code;
for (let i = 0; i < 20 && !code; i++) {
  const res = await fetch(`${env.mailUrl}/messages?to=${encodeURIComponent(email)}`);
  const messages = await res.json();
  code = messages.at(-1)?.text.match(/\b\d{6}\b/)?.[0];
  if (!code) await new Promise((r) => setTimeout(r, 250));
}
check('código de 6 dígitos chegou no e-mail', Boolean(code));

const verify = await fetch(`${env.url}/auth/v1/verify`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ type: 'email', email, token: code }),
});
const session = await verify.json();
check('código aceito e sessão criada', verify.ok && typeof session.access_token === 'string', JSON.stringify(session));

const me = await fetch(`${env.url}/auth/v1/user`, {
  headers: { ...headers, authorization: `Bearer ${session.access_token}` },
});
const user = await me.json();
check('sessão identifica a pessoa', me.ok && user.email === email);

const powersync = await fetch(`${env.powersyncUrl}/probes/liveness`).catch(() => null);
check('PowerSync responde', Boolean(powersync?.ok));

const noToken = await fetch(`${env.powersyncUrl}/sync/stream`, { method: 'POST', body: '{}' }).catch(() => null);
check('PowerSync recusa quem não tem sessão', noToken?.status === 401);

console.log('réplica ok.');
