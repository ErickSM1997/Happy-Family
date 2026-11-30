import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import type { Client } from 'pg';

import { admin, connect, newUser, query } from './helpers';

let db: Client;
beforeAll(async () => {
  db = await connect();
});
afterAll(async () => {
  await db.end();
});

const THEMES = ['memories', 'daily', 'feelings', 'dreams', 'us', 'gratitude'];

test('há 372 perguntas, 62 por tema, em rodízio', async () => {
  const rows = await admin<{ id: number; theme: string }>(db, 'select id, theme from public.questions order by id');
  expect(rows).toHaveLength(372);
  rows.forEach((row, index) => {
    expect(row.id).toBe(index + 1);
    expect(row.theme).toBe(THEMES[index % THEMES.length]);
  });
  const perTheme = await admin<{ theme: string; n: number }>(
    db,
    'select theme, count(*)::int as n from public.questions group by theme order by theme',
  );
  expect(perTheme.map((r) => r.n)).toEqual([62, 62, 62, 62, 62, 62]);
});

test('textos únicos, terminam em "?" e têm até 140 caracteres', async () => {
  const rows = await admin<{ text: string }>(db, "select texts->>'pt-BR' as text from public.questions");
  const texts = rows.map((r) => r.text);
  expect(new Set(texts.map((t) => t.toLocaleLowerCase('pt-BR'))).size).toBe(texts.length);
  for (const text of texts) {
    expect(text).toMatch(/\?$/);
    expect(text.length).toBeLessThanOrEqual(140);
    expect(text).toBe(text.trim());
  }
});

test('há 100 ideias com todos os campos e valores válidos', async () => {
  const rows = await admin<{
    id: number;
    title: string | null;
    why: string | null;
    how: string | null;
    duration: string;
    energy: string;
    place: string;
    cost: string;
    premium: boolean;
  }>(
    db,
    `select id, content->'pt-BR'->>'title' as title, content->'pt-BR'->>'why' as why, content->'pt-BR'->>'how' as how,
            duration, energy, place, cost, premium
     from public.idea_cards order by id`,
  );
  expect(rows).toHaveLength(100);
  expect(rows.map((r) => r.id)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  for (const row of rows) {
    expect(row.title?.length).toBeGreaterThan(0);
    expect(row.title?.length).toBeLessThanOrEqual(60);
    expect(row.why?.length).toBeGreaterThan(0);
    expect(row.why?.length).toBeLessThanOrEqual(200);
    expect(row.how?.length).toBeGreaterThan(0);
    expect(row.how?.length).toBeLessThanOrEqual(400);
    expect(['short', 'evening', 'day']).toContain(row.duration);
    expect(['low', 'medium', 'high']).toContain(row.energy);
    expect(['home', 'talk', 'out', 'full_day']).toContain(row.place);
    expect(['free', 'cheap', 'splurge']).toContain(row.cost);
  }
  expect(new Set(rows.map((r) => r.title?.toLocaleLowerCase('pt-BR'))).size).toBe(100);
  expect(rows.filter((r) => r.premium)).toHaveLength(40);
  for (const place of ['home', 'talk', 'out', 'full_day']) {
    expect(rows.filter((r) => r.place === place).length).toBeGreaterThanOrEqual(10);
  }
});

test('qualquer pessoa logada lê os catálogos; o app não escreve neles', async () => {
  const a = await newUser(db);
  const questions = await query<{ n: number }>(db, a, 'select count(*)::int as n from public.questions');
  expect(questions[0]?.n).toBe(372);
  const ideas = await query<{ n: number }>(db, a, 'select count(*)::int as n from public.idea_cards');
  expect(ideas[0]?.n).toBe(100);

  await expect(
    query(db, a, `insert into public.questions (id, theme, texts) values (999, 'daily', '{"pt-BR": "Oi?"}')`),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(query(db, a, `update public.idea_cards set premium = false`)).rejects.toMatchObject({ code: '42501' });
});

test('a migração do catálogo está em dia com os JSON', () => {
  const script = join(__dirname, '..', '..', 'scripts', 'build-catalog.mjs');
  expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
});
