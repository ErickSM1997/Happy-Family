import type { Client } from 'pg';

import type { AcceptResult, InviteResult } from './helpers';
import { admin, connect, first, insertRow, newUser, outsider, pairedCouple, query, rpc, soloSpace } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

type Row = { id: string; couple_id: string; created_by: string | null };

/** Uma linha de cada tabela de conteúdo, criada pela Ana. */
async function sampleContent(a: string, b: string, coupleId: string) {
  const category = await insertRow<Row>(db, a, 'categories', { couple_id: coupleId, name: 'Casa', color: 'teal' });
  const event = await insertRow<Row>(db, a, 'events', {
    couple_id: coupleId,
    title: 'Jantar',
    start_date: '2026-11-20',
    start_time: '20:00',
    end_date: '2026-11-20',
    end_time: '22:00',
    timezone: 'America/Sao_Paulo',
    category_id: category.id,
  });
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Pagar a luz', assignee_id: b });
  const list = await insertRow<Row>(db, a, 'lists', { couple_id: coupleId, name: 'Mercado', kind: 'grocery', icon: 'cart' });
  const item = await insertRow<Row>(db, a, 'list_items', { couple_id: coupleId, list_id: list.id, title: 'Café', position: 1 });
  const nudge = await insertRow<Row>(db, a, 'task_nudges', { couple_id: coupleId, task_id: task.id });
  return { categories: category, events: event, tasks: task, lists: list, list_items: item, task_nudges: nudge };
}

/** Coluna de texto que cada tabela deixa editar. */
const EDITABLE: Record<string, [string, string]> = {
  categories: ['name', 'Lar'],
  events: ['title', 'Jantar fora'],
  tasks: ['title', 'Pagar a conta de luz'],
  lists: ['name', 'Feira'],
  list_items: ['title', 'Café em grão'],
};

test('o par lê e altera; quem é de outro casal não vê nem altera', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { c } = await outsider(db);
  const rows = await sampleContent(a, b, coupleId);

  for (const [table, row] of Object.entries(rows)) {
    const seenByPartner = await query(db, b, `select id from public.${table} where id = $1`, [row.id]);
    expect({ table, count: seenByPartner.length }).toEqual({ table, count: 1 });
    const seenByOutsider = await query(db, c, `select id from public.${table} where id = $1`, [row.id]);
    expect({ table, count: seenByOutsider.length }).toEqual({ table, count: 0 });
  }
  for (const [table, [column, value]] of Object.entries(EDITABLE)) {
    const id = rows[table as keyof typeof rows].id;
    const byPartner = await query(db, b, `update public.${table} set ${column} = $2 where id = $1 returning id`, [id, value]);
    expect({ table, count: byPartner.length }).toEqual({ table, count: 1 });
    const byOutsider = await query(db, c, `update public.${table} set ${column} = 'x' where id = $1 returning id`, [id]);
    expect({ table, count: byOutsider.length }).toEqual({ table, count: 0 });
  }
});

test('não dá para criar conteúdo em outro casal nem fingir outro autor', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { c } = await outsider(db);
  await expect(insertRow(db, c, 'tasks', { couple_id: coupleId, title: 'Intrusa' })).rejects.toThrow(
    /row-level security/,
  );
  const task = await insertRow<Row & { created_at: string }>(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Comprar ração',
    created_by: b,
    created_at: '2000-01-01T00:00:00Z',
  });
  expect(task.created_by).toBe(a);
  expect(new Date(task.created_at).getFullYear()).toBeGreaterThan(2000);
});

test('colunas fixas não mudam', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const { coupleId: other } = await outsider(db);
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Lavar o carro' });
  await expect(query(db, a, 'update public.tasks set couple_id = $2 where id = $1', [task.id, other])).rejects.toThrow(
    /permission denied/,
  );
  await expect(query(db, a, 'update public.tasks set created_by = $2 where id = $1', [task.id, b])).rejects.toThrow(
    /permission denied/,
  );
  await expect(query(db, a, 'delete from public.tasks where id = $1', [task.id])).rejects.toThrow(/permission denied/);
});

test('responsável e dono precisam ser do casal', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const { c } = await outsider(db);
  await expect(insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'X', assignee_id: c })).rejects.toThrow(
    /invalid_assignee/,
  );
  await expect(
    insertRow(db, a, 'events', {
      couple_id: coupleId,
      title: 'X',
      start_date: '2026-11-20',
      end_date: '2026-11-20',
      timezone: 'America/Sao_Paulo',
      owner_id: c,
    }),
  ).rejects.toThrow(/invalid_owner/);
});

test('lista e categoria precisam ser do mesmo casal', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const { c, coupleId: other } = await outsider(db);
  const theirList = await insertRow<Row>(db, c, 'lists', { couple_id: other, name: 'Dela', kind: 'custom', icon: 'list' });
  const theirCategory = await insertRow<Row>(db, c, 'categories', { couple_id: other, name: 'Dela', color: 'sky' });
  await expect(
    insertRow(db, a, 'list_items', { couple_id: coupleId, list_id: theirList.id, title: 'X', position: 1 }),
  ).rejects.toThrow(/invalid_list/);
  await expect(
    insertRow(db, a, 'events', {
      couple_id: coupleId,
      title: 'X',
      start_date: '2026-11-20',
      end_date: '2026-11-20',
      timezone: 'America/Sao_Paulo',
      category_id: theirCategory.id,
    }),
  ).rejects.toThrow(/invalid_category/);
});

test('evento: fim antes do início e fuso inválido são recusados', async () => {
  const { a, coupleId } = await pairedCouple(db);
  const base = { couple_id: coupleId, title: 'X', timezone: 'America/Sao_Paulo' };
  await expect(insertRow(db, a, 'events', { ...base, start_date: '2026-11-20', end_date: '2026-11-19' })).rejects.toThrow(
    /check constraint/,
  );
  await expect(
    insertRow(db, a, 'events', { ...base, start_date: '2026-11-20', start_time: '20:00', end_date: '2026-11-20', end_time: '19:00' }),
  ).rejects.toThrow(/check constraint/);
  await expect(
    insertRow(db, a, 'events', { ...base, start_date: '2026-11-20', end_date: '2026-11-20', timezone: 'Lua/Base' }),
  ).rejects.toThrow(/invalid_timezone/);
});

test('concluir grava quem concluiu; reabrir limpa', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const task = await insertRow<Row>(db, a, 'tasks', { couple_id: coupleId, title: 'Pagar a luz', assignee_id: b });
  const done = first(
    await query<{ done_by: string | null }>(db, b, 'update public.tasks set done_at = now() where id = $1 returning done_by', [
      task.id,
    ]),
  );
  expect(done.done_by).toBe(b);
  const reopened = first(
    await query<{ done_by: string | null }>(db, a, 'update public.tasks set done_at = null where id = $1 returning done_by', [
      task.id,
    ]),
  );
  expect(reopened.done_by).toBeNull();
});

test('marcar item grava quem marcou', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const list = await insertRow<Row>(db, a, 'lists', { couple_id: coupleId, name: 'Mercado', kind: 'grocery', icon: 'cart' });
  const item = await insertRow<Row>(db, a, 'list_items', { couple_id: coupleId, list_id: list.id, title: 'Leite', position: 1 });
  expect(item.created_by).toBe(a);
  const checked = first(
    await query<{ checked_by: string | null }>(
      db,
      b,
      'update public.list_items set checked_at = now() where id = $1 returning checked_by',
      [item.id],
    ),
  );
  expect(checked.checked_by).toBe(b);
  const unchecked = first(
    await query<{ checked_by: string | null }>(
      db,
      b,
      'update public.list_items set checked_at = null where id = $1 returning checked_by',
      [item.id],
    ),
  );
  expect(unchecked.checked_by).toBeNull();
});

test('tarefa repetida exige data', async () => {
  const { a, coupleId } = await pairedCouple(db);
  await expect(insertRow(db, a, 'tasks', { couple_id: coupleId, title: 'Lavar roupa', repeat: 'weekly' })).rejects.toThrow(
    /check constraint/,
  );
});

test('a próxima da série não duplica', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  const first = await insertRow<Row>(db, a, 'tasks', {
    couple_id: coupleId,
    title: 'Lavar roupa',
    repeat: 'weekly',
    due_date: '2026-11-09',
  });
  const next = { couple_id: coupleId, title: 'Lavar roupa', repeat: 'weekly', due_date: '2026-11-16', series_id: first.id };
  await insertRow(db, a, 'tasks', next);
  await expect(insertRow(db, b, 'tasks', next)).rejects.toThrow(/duplicate key/);
});

test('preferências: cada um só vê e altera as próprias; nascem com o perfil', async () => {
  const { a, b } = await pairedCouple(db);
  const mine = await query<Record<string, unknown>>(db, a, 'select * from public.notification_prefs');
  expect(mine).toEqual([
    expect.objectContaining({
      id: a,
      all_enabled: true,
      task_assigned: true,
      task_completed: true,
      task_nudge: true,
      event_reminder: true,
      important_date: true,
      milestone: true,
    }),
  ]);
  const changed = await query(db, a, 'update public.notification_prefs set task_nudge = false where id = $1 returning id', [a]);
  expect(changed).toHaveLength(1);
  const partners = await query(db, a, 'update public.notification_prefs set all_enabled = false where id = $1 returning id', [b]);
  expect(partners).toHaveLength(0);
  const seen = await query<{ id: string }>(db, b, 'select id from public.notification_prefs');
  expect(seen.map((r) => r.id)).toEqual([b]);
});

test('ao entrar no casal, o que era do espaço solo vai junto', async () => {
  const ana = await newUser(db, { name: 'Ana' });
  const anaCouple = await soloSpace(db, ana);
  const invite = await rpc<InviteResult>(db, ana, 'create_invite');
  const bruno = await newUser(db, { name: 'Bruno' });
  const solo = await soloSpace(db, bruno);
  const task = await insertRow<Row>(db, bruno, 'tasks', { couple_id: solo, title: 'Trocar a lâmpada' });
  const list = await insertRow<Row>(db, bruno, 'lists', { couple_id: solo, name: 'Filmes', kind: 'watch', icon: 'clapperboard' });
  const item = await insertRow<Row>(db, bruno, 'list_items', { couple_id: solo, list_id: list.id, title: 'Duna', position: 1 });

  const result = await rpc<AcceptResult>(db, bruno, 'accept_invite', { p_code: invite.code });
  expect(result.ok).toBe(true);

  const moved = await admin<{ couple_id: string }>(
    db,
    `select couple_id from public.tasks where id = $1
     union all select couple_id from public.lists where id = $2
     union all select couple_id from public.list_items where id = $3`,
    [task.id, list.id, item.id],
  );
  expect(moved.map((r) => r.couple_id)).toEqual([anaCouple, anaCouple, anaCouple]);
  expect(await query(db, ana, 'select id from public.tasks where id = $1', [task.id])).toHaveLength(1);
});

test('bootstrap traz horários acordados e modo à distância', async () => {
  const { a, b, coupleId } = await pairedCouple(db);
  type Boot = {
    profile: { awake_from: string; awake_until: string };
    partner: { awake_from: string; awake_until: string };
    couple: { distance_mode: boolean };
  };
  const before = await rpc<Boot>(db, a, 'get_bootstrap');
  expect(before.profile).toEqual(expect.objectContaining({ awake_from: '08:00', awake_until: '23:00' }));
  expect(before.couple.distance_mode).toBe(false);

  await query(db, b, "update public.profiles set awake_from = '06:30', awake_until = '22:15' where id = auth.uid()");
  await query(db, a, 'update public.couples set distance_mode = true where id = $1', [coupleId]);
  const after = await rpc<Boot>(db, a, 'get_bootstrap');
  expect(after.partner).toEqual(expect.objectContaining({ awake_from: '06:30', awake_until: '22:15' }));
  expect(after.couple.distance_mode).toBe(true);
});
