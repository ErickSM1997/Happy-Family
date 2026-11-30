// Ajudantes dos testes de banco: rodam contra a réplica local (npm run stack:start).
import { Client, types } from 'pg';

import { asUser, createUser, readStackEnv, uniqueEmail } from '../../tests/support/stack';

// Datas (tipo date) chegam como texto "AAAA-MM-DD", sem conversão de fuso.
types.setTypeParser(1082, (value: string) => value);

export async function connect(): Promise<Client> {
  const client = new Client({ connectionString: readStackEnv().dbUrl });
  await client.connect();
  return client;
}

/** Chama uma função pública (RPC) como a pessoa `userId`, com argumentos nomeados. */
export async function rpc<T = unknown>(
  client: Client,
  userId: string,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const names = Object.keys(args);
  const params = names.map((name, i) => `${name} => $${i + 1}`).join(', ');
  return asUser(client, userId, async () => {
    const { rows } = await client.query(
      `select public.${fn}(${params}) as result`,
      names.map((name) => args[name]),
    );
    return rows[0]?.result as T;
  });
}

/** Executa SQL como a pessoa `userId` (sujeito às regras de acesso). */
export async function query<T = Record<string, unknown>>(
  client: Client,
  userId: string,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return asUser(client, userId, async () => (await client.query(sql, params)).rows as T[]);
}

/** Executa SQL como administrador (sem regras de acesso), para preparar cenários. */
export async function admin<T = Record<string, unknown>>(client: Client, sql: string, params: unknown[] = []): Promise<T[]> {
  return (await client.query(sql, params)).rows as T[];
}

/** Primeira linha de um resultado (falha se vier vazio). */
export function first<T>(rows: T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('a consulta não trouxe nenhuma linha');
  return row;
}

export async function currentVersions(client: Client): Promise<{ terms: string; privacy: string }> {
  const [row] = await admin<{ terms_version: string; privacy_version: string }>(
    client,
    'select terms_version, privacy_version from public.app_config',
  );
  if (!row) throw new Error('app_config vazio');
  return { terms: row.terms_version, privacy: row.privacy_version };
}

export async function acceptConsent(client: Client, userId: string): Promise<void> {
  const v = await currentVersions(client);
  await rpc(client, userId, 'accept_consent', {
    p_terms_version: v.terms,
    p_privacy_version: v.privacy,
    p_age_confirmed: true,
  });
}

/** Cria uma pessoa nova (e-mail único), com consentimento e, se pedido, nome. */
export async function newUser(client: Client, opts: { name?: string; consent?: boolean } = {}): Promise<string> {
  const id = await createUser(uniqueEmail());
  if (opts.consent !== false) await acceptConsent(client, id);
  if (opts.name) {
    await query(client, id, 'update public.profiles set name = $1 where id = auth.uid()', [opts.name]);
  }
  return id;
}

export async function soloSpace(
  client: Client,
  userId: string,
  startedOn = '2020-02-14',
  timezone = 'America/Sao_Paulo',
): Promise<string> {
  return rpc<string>(client, userId, 'create_space', { p_started_on: startedOn, p_timezone: timezone });
}

export type InviteResult = { code: string; expires_at: string };
export type AcceptResult =
  | { ok: true; couple_id: string; partner_name: string | null }
  | { ok: false; error: string };

/** Ana cria o espaço e o convite; Bruno aceita. */
export async function pairedCouple(client: Client) {
  const a = await newUser(client, { name: 'Ana' });
  const coupleId = await soloSpace(client, a);
  const invite = await rpc<InviteResult>(client, a, 'create_invite');
  const b = await newUser(client, { name: 'Bruno' });
  const result = await rpc<AcceptResult>(client, b, 'accept_invite', { p_code: invite.code });
  if (!result.ok) throw new Error(`pareamento falhou: ${JSON.stringify(result)}`);
  return { a, b, coupleId, code: invite.code };
}

/** Insere uma linha como a pessoa `userId` (sujeito às regras de acesso) e devolve a linha gravada. */
export async function insertRow<T = Record<string, unknown>>(
  client: Client,
  userId: string,
  table: string,
  row: Record<string, unknown>,
): Promise<T> {
  const cols = Object.keys(row);
  const values = cols.map((_, i) => `$${i + 1}`).join(', ');
  const rows = await query<T>(
    client,
    userId,
    `insert into public.${table} (${cols.join(', ')}) values (${values}) returning *`,
    cols.map((c) => row[c]),
  );
  return first(rows);
}

/** Pessoa sozinha no próprio espaço (para testar que outro casal não vê nada). */
export async function outsider(client: Client): Promise<{ c: string; coupleId: string }> {
  const c = await newUser(client, { name: 'Carla' });
  const coupleId = await soloSpace(client, c);
  return { c, coupleId };
}

/** Pessoa com espaço próprio e sem par (modo solo). */
export async function soloCouple(client: Client): Promise<{ s: string; coupleId: string }> {
  const s = await newUser(client, { name: 'Sol' });
  const coupleId = await soloSpace(client, s);
  return { s, coupleId };
}

/**
 * Abre uma transação como a pessoa `userId` numa conexão própria, para testar duas pessoas
 * agindo ao mesmo tempo. Quem chama decide quando fazer `commit` (ou `rollback`) e fechar.
 */
export async function beginAs(userId: string): Promise<Client> {
  const client = await connect();
  await client.query('begin');
  await client.query('set local role authenticated');
  await client.query(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify({ sub: userId, role: 'authenticated', aud: 'authenticated' }),
  ]);
  return client;
}
