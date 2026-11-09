import type { Client } from 'pg';

import { admin, connect, insertRow, pairedCouple, query, rpc } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Outbox = { user_id: string; type: string; data: Record<string, unknown>; url: string };
type Row = { id: string };

const outbox = (userId: string) =>
  admin<Outbox>(db, 'select user_id, type, data, url from public.notification_outbox where user_id = $1 order by id', [userId]);
const enqueue = (nowIso: string) => admin<{ n: number }>(db, 'select app.enqueue_due_reminders($1::timestamptz) as n', [nowIso]);
const setPrefs = (userId: string, patch: string) => admin(db, `update public.notification_prefs set ${patch} where id = $1`, [userId]);
const setProfile = (userId: string, patch: string) => admin(db, `update public.profiles set ${patch} where id = $1`, [userId]);

/** A Edge Function de envio usa a chave de serviço (papel service_role). */
async function asServer<T>(sql: string, params: unknown[]): Promise<T[]> {
  await db.query('begin');
  try {
    await db.query('set local role service_role');
    const { rows } = await db.query(sql, params);
    await db.query('commit');
    return rows as T[];
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
const claim = async () => (await asServer<Row>('select id from public.claim_notifications(500)', [])).map((r) => r.id);
const finish = (sent: string[], failed: string[]) =>
  asServer('select public.finish_notifications($1::bigint[], $2::bigint[], $3)', [sent, failed, 'fora do ar']);
const expireLease = (id: string) =>
  admin(db, "update public.notification_outbox set send_after = now() - interval '1 second' where id = $1", [id]);

test('tarefa passada para o par avisa só o par', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Pagar a luz', assignee_id: b });
  await insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Minha', assignee_id: a });
  await insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Dos dois' });
  expect(await outbox(b)).toEqual([
    { user_id: b, type: 'task_assigned', data: expect.objectContaining({ title: 'Pagar a luz', actor: 'Ana' }), url: `/task/${task.id}` },
  ]);
  expect(await outbox(a)).toEqual([]);
});

test('concluir avisa o par com o nome de quem fez', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Lavar a louça' });
  await query(db, b, 'update public.tasks set done_at = now() where id = $1', [task.id]);
  await query(db, b, "update public.tasks set title = 'Lavar a louça e secar' where id = $1", [task.id]);
  expect(await outbox(a)).toEqual([
    { user_id: a, type: 'task_completed', data: expect.objectContaining({ title: 'Lavar a louça', actor: 'Bruno' }), url: `/task/${task.id}` },
  ]);
  expect((await outbox(b)).filter((r) => r.type === 'task_completed')).toEqual([]);
});

test('cutucada chega ao par com o nível', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Trocar a lâmpada', assignee_id: b });
  await insertRow(db, a, 'task_nudges', { couple_id: coupleId, task_id: task.id });
  const nudges = (await outbox(b)).filter((r) => r.type === 'task_nudge');
  expect(nudges).toEqual([
    { user_id: b, type: 'task_nudge', data: expect.objectContaining({ title: 'Trocar a lâmpada', actor: 'Ana', level: 1 }), url: `/task/${task.id}` },
  ]);
});

test('chave do tipo desligada não grava; chave geral desliga tudo', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await setPrefs(b, 'task_assigned = false');
  await insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Sem aviso', assignee_id: b });
  expect(await outbox(b)).toEqual([]);

  await setPrefs(b, 'task_assigned = true, all_enabled = false');
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Também sem aviso', assignee_id: b });
  await insertRow(db, a, 'task_nudges', { couple_id: coupleId, task_id: task.id });
  expect(await outbox(b)).toEqual([]);
});

test('lembrete 1 hora antes cai na janela certa e não repete', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await insertRow(db, a, 'events', {
    couple_id: coupleId,
    title: 'Jantar',
    start_date: '2026-12-01',
    start_time: '20:00',
    end_date: '2026-12-01',
    end_time: '22:00',
    timezone: 'America/Sao_Paulo',
    owner_id: b,
    reminders: 2,
  });
  await enqueue('2026-12-01T21:40:00Z'); // 18:40 em São Paulo: cedo demais
  expect(await outbox(b)).toEqual([]);
  await enqueue('2026-12-01T22:00:00Z'); // 19:00 em São Paulo
  await enqueue('2026-12-01T22:05:00Z'); // de novo: não duplica
  expect(await outbox(b)).toEqual([
    {
      user_id: b,
      type: 'event_reminder',
      data: expect.objectContaining({ title: 'Jantar', offset: 'hour', all_day: false, time: '20:00' }),
      url: expect.stringMatching(/^\/event\/.+\?date=2026-12-01$/),
    },
  ]);
  expect(await outbox(a)).toEqual([]);
});

test('dia inteiro: às 9h no fuso de cada um', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await setProfile(b, "timezone = 'Europe/Lisbon'");
  await insertRow(db, a, 'events', {
    couple_id: coupleId,
    title: 'Feira de artesanato',
    start_date: '2026-12-05',
    end_date: '2026-12-05',
    timezone: 'America/Sao_Paulo',
    reminders: 1,
  });
  await enqueue('2026-12-05T09:00:00Z'); // 9h em Lisboa, 6h em São Paulo
  expect((await outbox(b)).map((r) => r.type)).toEqual(['event_reminder']);
  expect(await outbox(a)).toEqual([]);
  await enqueue('2026-12-05T12:00:00Z'); // 9h em São Paulo
  expect((await outbox(a)).map((r) => [r.type, r.data.all_day])).toEqual([['event_reminder', true]]);
});

test('aniversário do par às 9h e marco de 100 dias para os dois', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await setProfile(b, "birthday = '1990-12-07'");
  await admin(db, "update public.couples set started_on = '2026-08-30' where id = $1", [coupleId]); // dia 100 = 2026-12-07
  await enqueue('2026-12-07T12:00:00Z');
  expect((await outbox(a)).map((r) => [r.type, r.data.kind])).toEqual(
    expect.arrayContaining([
      ['important_date', 'birthday'],
      ['milestone', 'days'],
    ]),
  );
  expect((await outbox(b)).map((r) => [r.type, r.data.kind])).toEqual([['milestone', 'days']]);
});

test('aparelho: cada um registra o seu; o mesmo celular passa para quem entrou por último', async () => {
  const { a, b } = await pairedCouple(db);
  const token = `ExponentPushToken[teste-${Date.now()}]`;
  await rpc(db, a, 'register_device', { p_token: token, p_platform: 'ios' });
  await rpc(db, b, 'register_device', { p_token: token, p_platform: 'ios' });
  const owners = await admin<{ user_id: string }>(db, 'select user_id from public.devices where push_token = $1', [token]);
  expect(owners).toEqual([{ user_id: b }]);
  await expect(rpc(db, a, 'register_device', { p_token: 'qualquer-coisa', p_platform: 'ios' })).rejects.toThrow(/invalid_token/);
  await expect(query(db, a, 'select * from public.devices')).rejects.toThrow(/permission denied/);
  await expect(query(db, a, 'select * from public.notification_outbox')).rejects.toThrow(/permission denied/);
});

test('só o servidor pega a fila de envio', async () => {
  const { a } = await pairedCouple(db);
  await expect(rpc(db, a, 'claim_notifications', { p_limit: 10 })).rejects.toThrow(/permission denied/);
});

test('a próxima vez de uma tarefa repetida não chega como "passou uma tarefa para você"', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Row>(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Trocar a roupa de cama',
    assignee_id: b,
    due_date: '2026-11-10',
    repeat: 'weekly',
  });
  // Ana conclui: o app marca a feita e cria a próxima da série (que continua com Bruno).
  await query(db, a, 'update public.tasks set done_at = now() where id = $1', [task.id]);
  await insertRow(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Trocar a roupa de cama',
    assignee_id: b,
    due_date: '2026-11-17',
    repeat: 'weekly',
    series_id: task.id,
  });
  expect((await outbox(b)).map((r) => r.type)).toEqual(['task_assigned', 'task_completed']);
});

test('duas execuções do envio ao mesmo tempo não mandam o mesmo aviso duas vezes', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  await insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Comprar pão', assignee_id: b });
  // A réplica guarda a fila dos outros testes: deixa pendente só o aviso deste.
  await admin(db, 'update public.notification_outbox set sent_at = now() where sent_at is null and user_id <> $1', [b]);
  const [mine] = await admin<Row>(db, 'select id from public.notification_outbox where user_id = $1 and sent_at is null', [b]);
  if (!mine) throw new Error('o aviso não entrou na fila');

  expect(await claim()).toContain(mine.id);
  // Outra execução (o aviso seguinte, ou o agendamento do minuto) chega enquanto a primeira envia.
  expect(await claim()).not.toContain(mine.id);

  // O envio falhou: volta para a fila só mais tarde.
  await finish([], [mine.id]);
  expect(await claim()).not.toContain(mine.id);
  await expireLease(mine.id);
  expect(await claim()).toContain(mine.id);

  // A execução caiu sem marcar nada: passado o prazo, outra tenta de novo.
  await expireLease(mine.id);
  expect(await claim()).toContain(mine.id);

  // Enviado: sai da fila de vez.
  await finish([mine.id], []);
  await expireLease(mine.id);
  expect(await claim()).not.toContain(mine.id);
});
