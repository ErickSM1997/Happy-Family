// Sincronização de verdade entre dois "celulares" (clientes PowerSync em Node) e o servidor local.
// Rodar: npm run stack:start && npm run test:sync
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import pg from 'pg';

import { type Device, device, newCouple, nowIso, soloPerson, stackEnv, uuid, waitFor } from './support.ts';

const devices: Device[] = [];
const sql = new pg.Client({ connectionString: stackEnv().dbUrl });
await sql.connect();

after(async () => {
  for (const d of devices) await d.close().catch(() => undefined);
  await sql.end();
});

async function open(userId: string, ...rest: Parameters<typeof device> extends [string, ...infer R] ? R : never) {
  const d = await device(userId, ...rest);
  devices.push(d);
  return d;
}

const has = (d: Device, table: string, id: string) => async () =>
  (await d.db.getOptional(`select id from ${table} where id = ?`, [id])) !== null;

async function serverCount(table: string, where: string, params: unknown[]): Promise<number> {
  const { rows } = await sql.query(`select count(*)::int as n from public.${table} where ${where}`, params);
  return rows[0].n as number;
}

test('o par vê a tarefa em até 3 s', async () => {
  const { a, b, coupleId } = await newCouple();
  const ana = await open(a);
  const bruno = await open(b);

  const id = uuid();
  const start = Date.now();
  await ana.db.execute('insert into tasks (id, couple_id, title, assignee_id, created_by, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)', [
    id,
    coupleId,
    'Pagar a luz',
    b,
    a,
    nowIso(),
    nowIso(),
  ]);
  await waitFor(has(bruno, 'tasks', id), 5000, 'tarefa da Ana no aparelho do Bruno');
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 3000, `levou ${elapsed} ms`);
});

test('criado offline sobe uma vez só, mesmo se a conexão cair depois do envio', async () => {
  const { a, b, coupleId } = await newCouple();
  // A primeira tentativa de envio "cai" depois de o servidor gravar: o aparelho manda tudo de novo.
  let dropped = false;
  const ana = await open(a, (upload) => async (db) => {
    if (dropped) return upload(db);
    dropped = true;
    const flaky = {
      getNextCrudTransaction: async () => {
        const tx = await db.getNextCrudTransaction();
        return tx && { ...tx, crud: tx.crud, complete: async () => Promise.reject(new Error('a conexão caiu')) };
      },
    } as unknown as typeof db;
    return upload(flaky);
  });
  const bruno = await open(b);

  const listId = uuid();
  await ana.db.execute('insert into lists (id, couple_id, name, kind, icon, checked_to_end) values (?, ?, ?, ?, ?, 1)', [
    listId,
    coupleId,
    'Mercado',
    'grocery',
    'cart',
  ]);
  await ana.drained();

  await ana.db.disconnect();
  const taskId = uuid();
  const eventId = uuid();
  const itemId = uuid();
  await ana.db.writeTransaction(async (tx) => {
    await tx.execute('insert into tasks (id, couple_id, title) values (?, ?, ?)', [taskId, coupleId, 'Comprar ração']);
    await tx.execute(
      'insert into events (id, couple_id, title, kind, start_date, end_date, timezone, repeat, repeat_interval, repeat_weekdays, reminders) values (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 0)',
      [eventId, coupleId, 'Jantar', 'event', '2026-11-20', '2026-11-20', 'America/Sao_Paulo', 'none'],
    );
    await tx.execute('insert into list_items (id, couple_id, list_id, title, position) values (?, ?, ?, ?, ?)', [
      itemId,
      coupleId,
      listId,
      'Café',
      1,
    ]);
  });

  await ana.connect();
  await ana.drained();
  await ana.db.disconnect();
  await ana.connect();

  await waitFor(has(bruno, 'list_items', itemId), 5000, 'item no aparelho do Bruno');
  assert.equal(await serverCount('tasks', 'id = $1', [taskId]), 1);
  assert.equal(await serverCount('events', 'id = $1', [eventId]), 1);
  assert.equal(await serverCount('list_items', 'id = $1', [itemId]), 1);
  for (const [table, id] of [
    ['tasks', taskId],
    ['events', eventId],
    ['list_items', itemId],
  ] as const) {
    const rows = await bruno.db.getAll(`select id from ${table} where id = ?`, [id]);
    assert.equal(rows.length, 1, `${table} duplicado no aparelho do Bruno`);
  }
  assert.ok(dropped, 'o envio com queda aconteceu');
});

test('campos diferentes do mesmo item: as duas alterações ficam', async () => {
  const { a, b, coupleId } = await newCouple();
  const ana = await open(a);
  const bruno = await open(b);
  const id = uuid();
  await ana.db.execute('insert into tasks (id, couple_id, title) values (?, ?, ?)', [id, coupleId, 'Pagar a luz']);
  await waitFor(has(bruno, 'tasks', id), 5000, 'tarefa no Bruno');

  const doneAt = nowIso();
  await Promise.all([
    ana.db.execute('update tasks set title = ? where id = ?', ['Pagar a conta de luz', id]),
    bruno.db.execute('update tasks set done_at = ? where id = ?', [doneAt, id]),
  ]);
  await Promise.all([ana.drained(), bruno.drained()]);

  const { rows } = await sql.query('select title, done_at, done_by from public.tasks where id = $1', [id]);
  assert.equal(rows[0].title, 'Pagar a conta de luz');
  assert.notEqual(rows[0].done_at, null);
  assert.equal(rows[0].done_by, b);
  await waitFor(
    async () => {
      const row = await ana.db.getOptional<{ title: string; done_at: string | null }>('select title, done_at from tasks where id = ?', [id]);
      return row?.title === 'Pagar a conta de luz' && row.done_at !== null;
    },
    5000,
    'Ana com as duas alterações',
  );
});

test('outro casal nunca recebe', async () => {
  const { a, coupleId } = await newCouple();
  const { c, coupleId: theirs } = await soloPerson();
  const ana = await open(a);
  const carla = await open(c);

  await ana.db.execute('insert into tasks (id, couple_id, title) values (?, ?, ?)', [uuid(), coupleId, 'Segredo do casal']);
  await ana.drained();
  const own = uuid();
  await carla.db.execute('insert into tasks (id, couple_id, title) values (?, ?, ?)', [own, theirs, 'Da Carla']);
  await waitFor(async () => (await carla.db.getAll('select id from tasks where id = ?', [own])).length === 1, 5000, 'tarefa da Carla');
  // A tarefa da Carla foi e voltou do servidor; nada do outro casal chegou junto.
  await new Promise((resolve) => setTimeout(resolve, 500));
  const all = await carla.db.getAll<{ couple_id: string }>('select couple_id from tasks');
  assert.deepEqual(
    all.map((r) => r.couple_id),
    [theirs],
  );
});

test('escrita recusada não trava a fila e some do aparelho', async () => {
  const { a, b, coupleId } = await newCouple();
  const { c } = await soloPerson();
  const ana = await open(a);
  const bruno = await open(b);

  const refused = uuid();
  const accepted = uuid();
  // Responsável de fora do casal: o servidor recusa (invalid_assignee).
  await ana.db.execute('insert into tasks (id, couple_id, title, assignee_id) values (?, ?, ?, ?)', [refused, coupleId, 'Intrusa', c]);
  await ana.db.execute('insert into tasks (id, couple_id, title) values (?, ?, ?)', [accepted, coupleId, 'Válida']);

  await waitFor(has(bruno, 'tasks', accepted), 5000, 'tarefa válida no Bruno');
  await waitFor(async () => !(await has(ana, 'tasks', refused)()), 5000, 'tarefa recusada sumiu da Ana');
  assert.equal(await serverCount('tasks', 'id = $1', [refused]), 0);
});

test('preferências só da própria pessoa', async () => {
  const { a, b } = await newCouple();
  const ana = await open(a);
  const bruno = await open(b);
  const mine = await ana.db.getAll<{ id: string }>('select id from notification_prefs');
  const his = await bruno.db.getAll<{ id: string }>('select id from notification_prefs');
  assert.deepEqual(
    mine.map((r) => r.id),
    [a],
  );
  assert.deepEqual(
    his.map((r) => r.id),
    [b],
  );
});
