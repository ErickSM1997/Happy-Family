// Ajudantes para testar contra a réplica local do Supabase (npm run stack:start).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Client } from 'pg';

export type StackEnv = {
  url: string;
  anonKey: string;
  serviceKey: string;
  jwtSecret: string;
  dbUrl: string;
  mailUrl: string;
};

const ENV_FILE = join(__dirname, '..', '..', '.stack', 'env.json');

export function readStackEnv(): StackEnv {
  if (!existsSync(ENV_FILE)) {
    throw new Error('A réplica local não está rodando: rode `npm run stack:start` antes destes testes.');
  }
  return JSON.parse(readFileSync(ENV_FILE, 'utf8')) as StackEnv;
}

/**
 * Executa `fn` numa transação como o usuário `userId` (papel authenticated),
 * do mesmo jeito que o PostgREST faz numa requisição com o token dessa pessoa.
 */
export async function asUser<T>(client: Client, userId: string, fn: () => Promise<T>): Promise<T> {
  await client.query('begin');
  try {
    await client.query('set local role authenticated');
    await client.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: userId, role: 'authenticated', aud: 'authenticated' }),
    ]);
    const result = await fn();
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

/** Cria uma conta já confirmada pela API de administração do Auth e devolve o id. */
export async function createUser(email: string, metadata: Record<string, unknown> = { locale: 'pt-BR' }): Promise<string> {
  const env = readStackEnv();
  const res = await fetch(`${env.url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: env.serviceKey,
      authorization: `Bearer ${env.serviceKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ email, email_confirm: true, user_metadata: metadata }),
  });
  if (!res.ok) throw new Error(`createUser(${email}) falhou: ${res.status} ${await res.text()}`);
  const user = (await res.json()) as { id: string };
  return user.id;
}

/** Último código de 6 dígitos que chegou na caixa de e-mail local para `email`. */
export async function latestCode(email: string): Promise<string> {
  const env = readStackEnv();
  const res = await fetch(`${env.mailUrl}/messages?to=${encodeURIComponent(email.toLowerCase())}`);
  const messages = (await res.json()) as { text: string }[];
  const code = messages.at(-1)?.text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error(`Nenhum código chegou para ${email}.`);
  return code;
}

/** E-mail único por teste, para os testes não dependerem uns dos outros. */
export function uniqueEmail(prefix = 'teste'): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}.${suffix}@exemplo.com`;
}
