import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import pg from 'pg';

import { collectErrors, signInExisting } from './support/flows';

/** Fase 4 (Casa justa) com o casal de exemplo, um "celular" para cada um. */
test.describe.configure({ mode: 'serial' });

const COUPLE = 'c0c0c0c0-0000-4000-8000-00000000c0c0';
const TRASH = 'a1000000-0000-4000-8000-000000000006'; // "Tirar o lixo", com rodízio, da Ana.
const env = JSON.parse(readFileSync(join(__dirname, '..', '.stack', 'env.json'), 'utf8')) as { dbUrl: string };

let anaContext: BrowserContext;
let brunoContext: BrowserContext;
let ana: Page;
let bruno: Page;
let errors: string[] = [];
const sql = new pg.Client({ connectionString: env.dbUrl });
const stamp = () => String(Date.now()).slice(-6);

test.beforeAll(async ({ browser }) => {
  await sql.connect();
  // Cada rodada começa igual: o lixo em aberto com a Ana e sem a "próxima vez".
  await sql.query('delete from public.tasks where series_id = $1', [TRASH]);
  await sql.query('update public.tasks set done_at = null, assignee_id = (select created_by from public.tasks where id = $1) where id = $1', [TRASH]);
  await sql.query("delete from public.tasks where couple_id = $1 and logged and title like 'Paguei a conta de luz %'", [COUPLE]);

  anaContext = await browser.newContext();
  brunoContext = await browser.newContext();
  ana = await anaContext.newPage();
  bruno = await brunoContext.newPage();
  errors = [...collectErrors(ana), ...collectErrors(bruno)];
  await signInExisting(ana, 'ana@exemplo.com');
  await signInExisting(bruno, 'bruno@exemplo.com');
});

test.afterAll(async () => {
  await sql.end();
  await anaContext.close();
  await brunoContext.close();
});

const share = async (page: Page) => (await page.getByTestId('balance-card').getByLabel(/^Fazer:/).getAttribute('aria-label')) ?? '';

test('o equilíbrio da semana aparece para os dois, com a sugestão para quem fez menos', async () => {
  await expect(ana.getByTestId('balance-headline')).toHaveText('Esta semana você segurou mais.');
  await expect(bruno.getByTestId('balance-headline')).toHaveText('Esta semana Ana segurou mais.');
  await expect(bruno.getByTestId('balance-suggestion')).toContainText('Que tal você puxar');
});

test('Bruno registra "Eu que lembrei" e a barra da Ana muda', async () => {
  const before = await share(ana);
  await bruno.getByTestId('quick-create').click();
  await bruno.getByTestId('create-log').click();
  await bruno.getByTestId('task-log-title').fill(`Paguei a conta de luz ${stamp()}`);
  await bruno.getByRole('tab', { name: 'Pesada' }).click();
  await bruno.getByTestId('task-log-save').click();
  await expect.poll(() => share(ana), { timeout: 20_000 }).not.toBe(before);
});

test('rodízio: Ana tira o lixo e a próxima vez fica com o Bruno', async () => {
  await ana.getByTestId('tab-todo').click();
  await ana.getByTestId('todo').getByTestId(`task-check-${TRASH}`).click();
  await expect
    .poll(
      async () =>
        (await sql.query<{ assignee: string }>("select p.name as assignee from public.tasks t join public.profiles p on p.id = t.assignee_id where t.series_id = $1", [TRASH]))
          .rows[0]?.assignee,
      { timeout: 20_000 },
    )
    .toBe('Bruno');
  await bruno.getByTestId('tab-todo').click();
  await expect(bruno.getByText('Tirar o lixo').first()).toBeVisible();
});

test('o detalhe mostra as 4 semanas e de onde veio cada ponto', async () => {
  await ana.getByTestId('tab-home').click();
  await ana.getByTestId('balance-card').click();
  await expect(ana.getByTestId('balance-screen')).toContainText('Últimas 4 semanas');
  await expect(ana.getByTestId('balance-screen')).toContainText('Faxina no banheiro');
});

test('sem erros no console', () => {
  expect(errors).toEqual([]);
});
