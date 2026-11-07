// Ajudantes dos testes de sincronização: contas reais no Auth local, chamadas reais ao PostgREST
// e clientes PowerSync (Node) ligados ao serviço local. Rode antes: npm run stack:start.
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PowerSyncDatabase } from '@powersync/node';
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { AppSchema } from '../../src/lib/powersync/schema.ts';
import { createUploader } from '../../src/lib/powersync/upload.ts';

export type StackEnv = {
  url: string;
  anonKey: string;
  serviceKey: string;
  jwtSecret: string;
  dbUrl: string;
  powersyncUrl: string;
};

const ROOT = process.cwd();
const DB_DIR = join(ROOT, '.stack', 'sync-tests');

export function stackEnv(): StackEnv {
  const file = join(ROOT, '.stack', 'env.json');
  if (!existsSync(file)) throw new Error('A réplica local não está rodando: rode `npm run stack:start`.');
  const env = JSON.parse(readFileSync(file, 'utf8')) as StackEnv;
  if (!env.powersyncUrl) throw new Error('O PowerSync local não está no .stack/env.json: rode `npm run stack:start`.');
  return env;
}

/** Token igual ao que o Auth emite (HS256 com a chave da réplica local). */
export function tokenFor(userId: string): string {
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg: 'HS256', typ: 'JWT' });
  const payload = b64({ sub: userId, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600 });
  const signature = createHmac('sha256', stackEnv().jwtSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

export function apiAs(userId: string): SupabaseClient {
  const env = stackEnv();
  const token = tokenFor(userId);
  return createClient(env.url, env.anonKey, { accessToken: async () => token });
}

async function createUser(name: string): Promise<string> {
  const env = stackEnv();
  const email = `sync.${name.toLowerCase()}.${randomUUID().slice(0, 8)}@exemplo.com`;
  const res = await fetch(`${env.url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: env.serviceKey, authorization: `Bearer ${env.serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ email, email_confirm: true, user_metadata: { locale: 'pt-BR', name } }),
  });
  if (!res.ok) throw new Error(`não criou ${email}: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { id: string }).id;
}

async function rpc<T>(userId: string, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await apiAs(userId).rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

async function consentedUser(name: string): Promise<string> {
  const id = await createUser(name);
  const boot = await rpc<{ consent: { terms_version: string; privacy_version: string } }>(id, 'get_bootstrap');
  await rpc(id, 'accept_consent', {
    p_terms_version: boot.consent.terms_version,
    p_privacy_version: boot.consent.privacy_version,
    p_age_confirmed: true,
  });
  return id;
}

/** Ana cria o espaço e o convite; Bruno aceita. */
export async function newCouple(): Promise<{ a: string; b: string; coupleId: string }> {
  const a = await consentedUser('Ana');
  const coupleId = await rpc<string>(a, 'create_space', { p_started_on: '2021-03-14', p_timezone: 'America/Sao_Paulo' });
  const invite = await rpc<{ code: string }>(a, 'create_invite');
  const b = await consentedUser('Bruno');
  const result = await rpc<{ ok: boolean }>(b, 'accept_invite', { p_code: invite.code });
  if (!result.ok) throw new Error('pareamento falhou');
  return { a, b, coupleId };
}

export async function soloPerson(): Promise<{ c: string; coupleId: string }> {
  const c = await consentedUser('Carla');
  const coupleId = await rpc<string>(c, 'create_space', { p_started_on: '2022-01-01', p_timezone: 'Europe/Lisbon' });
  return { c, coupleId };
}

export type Device = {
  db: PowerSyncDatabase;
  connect: () => Promise<void>;
  /** Espera a fila do aparelho esvaziar (tudo enviado). */
  drained: () => Promise<void>;
  close: () => Promise<void>;
};

type Uploader = (db: AbstractPowerSyncDatabase) => Promise<void>;

/** Um "celular": banco local próprio, conectado como `userId`. */
export async function device(userId: string, wrapUpload?: (upload: Uploader) => Uploader): Promise<Device> {
  mkdirSync(DB_DIR, { recursive: true });
  const db = new PowerSyncDatabase({
    schema: AppSchema,
    database: { dbFilename: `${userId}-${randomUUID().slice(0, 8)}.db`, dbLocation: DB_DIR },
  });
  const upload = createUploader(apiAs(userId));
  const connector = {
    fetchCredentials: async () => ({ endpoint: stackEnv().powersyncUrl, token: tokenFor(userId) }),
    uploadData: wrapUpload ? wrapUpload(upload) : upload,
  };
  const connect = async () => {
    await db.connect(connector, { crudUploadThrottleMs: 50, retryDelayMs: 200 });
    await db.waitForFirstSync();
  };
  await connect();
  return {
    db,
    connect,
    drained: async () => {
      await waitFor(async () => (await db.getNextCrudTransaction()) === null, 10_000, 'fila do aparelho vazia');
    },
    close: async () => {
      await db.disconnectAndClear();
      await db.close();
    },
  };
}

/** Repete `check` até dar verdadeiro; devolve quanto tempo levou (ms). */
export async function waitFor(check: () => Promise<boolean>, timeoutMs: number, what: string): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await check()) return Date.now() - start;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`não aconteceu em ${timeoutMs} ms: ${what}`);
}

export const nowIso = () => new Date().toISOString();
export const uuid = () => randomUUID();
