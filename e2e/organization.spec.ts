import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import pg from 'pg';

import { collectErrors, signInExisting } from './support/flows';

/**
 * Fase 2 com o casal de exemplo (Ana e Bruno), cada um num "celular" (contexto) próprio.
 * Os dois entram uma vez só (o Auth limita um código por minuto por e-mail) e os testes seguem em série.
 */
test.describe.configure({ mode: 'serial' });

const MERCADO = '11000000-0000-4000-8000-000000000001';
const BRUNO = 'b0b0b0b0-0000-4000-8000-00000000b0b0';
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

/** Volta das telas empilhadas (lista, detalhe, folha) até as abas. */
async function toTabs(page: Page) {
  for (let i = 0; i < 5 && !(await page.getByTestId('tab-home').isVisible()); i++) {
    await page.goBack();
    await page.waitForTimeout(300);
  }
}

async function openTodo(page: Page, segment: 'Tarefas' | 'Listas') {
  await toTabs(page);
  await page.getByTestId('tab-todo').click();
  await page.getByRole('tab', { name: segment }).click();
}

/** Abre a lista Mercado navegando pelo app (abrir o endereço direto recarrega a página e volta ao Início). */
async function openMercado(page: Page) {
  await openTodo(page, 'Listas');
  await page.getByTestId(`list-card-${MERCADO}`).click();
  await expect(page.getByTestId('list-screen').filter({ visible: true })).toBeVisible();
}

async function createTask(page: Page, title: string, assignee: 'Bruno' | 'Ana' | 'Os dois') {
  await page.getByTestId('quick-create').click();
  await page.getByTestId('task-title-input').fill(title);
  await page.getByRole('tab', { name: assignee, exact: true }).click();
  await page.getByTestId('task-save').click();
}

test('tarefa criada por um aparece no outro em até 3 s', async () => {
  const title = `Pagar o condomínio ${stamp()}`;
  await openTodo(bruno, 'Tarefas');
  await openTodo(ana, 'Tarefas');
  await createTask(ana, title, 'Bruno');
  await expect(bruno.getByText(title)).toBeVisible({ timeout: 3_000 });
});

test('offline: criar tarefa e item, reconectar, aparece uma vez só nos dois', async () => {
  const task = `Levar o lixo ${stamp()}`;
  const item = `Azeite ${stamp()}`;
  await openTodo(bruno, 'Tarefas');
  await brunoContext.setOffline(true);
  await expect(bruno.getByText('Sem internet').filter({ visible: true }).first()).toBeVisible();

  await createTask(bruno, task, 'Os dois');
  await expect(bruno.getByText(task)).toBeVisible();
  await openMercado(bruno);
  await bruno.getByTestId('list-add-input').fill(item);
  await bruno.getByTestId('list-add').click();
  await expect(bruno.getByText(item)).toBeVisible();

  // Ainda offline: nada chegou ao servidor.
  await bruno.waitForTimeout(1_500);
  const before = await sql.query('select count(*)::int as n from public.tasks where title = $1', [task]);
  expect(before.rows[0].n).toBe(0);

  await brunoContext.setOffline(false);
  await openTodo(ana, 'Tarefas');
  await expect(ana.getByText(task)).toHaveCount(1, { timeout: 20_000 });
  await openMercado(ana);
  await expect(ana.getByText(item)).toHaveCount(1, { timeout: 20_000 });

  await bruno.reload();
  await expect(bruno.getByTestId('home')).toBeVisible();
  await openMercado(bruno);
  await expect(bruno.getByText(item)).toHaveCount(1, { timeout: 20_000 });
  const after = await sql.query(
    'select (select count(*)::int from public.tasks where title = $1) as tasks, (select count(*)::int from public.list_items where title = $2) as items',
    [task, item],
  );
  expect(after.rows[0]).toEqual({ tasks: 1, items: 1 });
});

test('cutucar: o par recebe e o botão espera 1 hora', async () => {
  const title = `Regar as plantas ${stamp()}`;
  await openTodo(ana, 'Tarefas');
  await createTask(ana, title, 'Bruno');
  await ana.getByText(title).click();
  await ana.getByTestId('task-nudge').click();
  await expect(ana.getByTestId('task-nudge-hint')).toContainText('Dá para cutucar de novo às');
  await expect(ana.getByTestId('task-nudge')).toBeDisabled();
  await expect
    .poll(
      async () =>
        (
          await sql.query(
            "select data->>'level' as level from public.notification_outbox where user_id = $1 and type = 'task_nudge' and data->>'title' = $2",
            [BRUNO, title],
          )
        ).rows,
      { timeout: 10_000 },
    )
    .toEqual([{ level: '1' }]);
});

test('evento semanal aparece na semana seguinte', async () => {
  const title = `Aula de cerâmica ${stamp()}`;
  await toTabs(ana);
  await ana.getByTestId('tab-calendar').click();
  await ana.getByTestId('quick-create').click();
  await ana.getByTestId('event-title-input').fill(title);
  await ana.getByRole('radio', { name: 'Toda semana' }).click();
  await ana.getByTestId('event-save').click();
  await ana.getByRole('tab', { name: 'Semana' }).click();
  const agenda = ana.getByTestId('calendar');
  await expect(agenda.getByText(title)).toHaveCount(1);
  await ana.getByTestId('agenda-next').click();
  await expect(agenda.getByText(title)).toHaveCount(1);
  // O par vê na agenda dele.
  await toTabs(bruno);
  await bruno.getByTestId('tab-calendar').click();
  await bruno.getByRole('tab', { name: 'Lista', exact: true }).click();
  await expect(bruno.getByTestId('calendar').getByText(title).first()).toBeVisible({ timeout: 5_000 });
});

test('lista: adicionar, marcar no outro aparelho e desmarcar tudo', async () => {
  const item = `Manjericão ${stamp()}`;
  await openMercado(ana);
  await openMercado(bruno);
  await ana.getByTestId('list-add-input').fill(item);
  await ana.getByTestId('list-add').click();
  await expect(bruno.getByText(item)).toBeVisible({ timeout: 5_000 });

  await bruno.getByRole('checkbox', { name: `Marcar “${item}”` }).click();
  await expect(ana.getByRole('checkbox', { name: `Desmarcar “${item}”` })).toBeVisible({ timeout: 5_000 });

  await ana.getByTestId('list-uncheck-all').click();
  await expect(bruno.getByRole('checkbox', { name: `Marcar “${item}”` })).toBeVisible({ timeout: 5_000 });
});

test('sem erros no console durante a fase', async () => {
  expect(errors).toEqual([]);
});
