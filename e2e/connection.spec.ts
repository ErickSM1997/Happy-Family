import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import pg from 'pg';

import { collectErrors, signInExisting } from './support/flows';

/**
 * Fase 3 (Conexão) com o casal de exemplo, cada um num "celular" (contexto) próprio.
 * Os dois entram uma vez só (o Auth limita um código por minuto por e-mail) e os testes seguem em série.
 */
test.describe.configure({ mode: 'serial' });

const COUPLE = 'c0c0c0c0-0000-4000-8000-00000000c0c0';
const IDEA = 11; // "Dança na cozinha": ninguém curtiu no exemplo.
const IDEA_TITLE = 'Dança na cozinha';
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
  // Cada rodada começa do mesmo ponto: pergunta de hoje sem respostas e a ideia sem curtidas.
  await sql.query('delete from public.question_answers where couple_id = $1 and day = app.couple_today($1)', [COUPLE]);
  await sql.query('delete from public.daily_questions where couple_id = $1 and day = app.couple_today($1)', [COUPLE]);
  await sql.query('delete from public.idea_swipes where couple_id = $1 and idea_id = $2', [COUPLE, IDEA]);
  await sql.query("delete from public.events where couple_id = $1 and kind = 'plan' and title = $2", [COUPLE, IDEA_TITLE]);
  await sql.query('delete from public.plans where couple_id = $1 and idea_id = $2', [COUPLE, IDEA]);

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

/** Volta das telas empilhadas até as abas. */
async function toTabs(page: Page) {
  for (let i = 0; i < 6 && !(await page.getByTestId('tab-home').isVisible()); i++) {
    await page.goBack();
    await page.waitForTimeout(300);
  }
}

async function openUs(page: Page, row?: 'polls' | 'ideas' | 'notes' | 'stories' | 'know') {
  await toTabs(page);
  await page.getByTestId('tab-more').click();
  await expect(page.getByTestId('us-section')).toBeVisible();
  if (row) await page.getByTestId(`us-${row}`).click();
}

test('pergunta do dia: a resposta só aparece quando os dois respondem', async () => {
  const anaText = `Que você sempre guarda o último pedaço para mim ${stamp()}`;
  const brunoText = `Seu abraço quando eu chego em casa ${stamp()}`;

  await toTabs(ana);
  await ana.getByTestId('tab-home').click();
  await ana.getByTestId('home-question').click();
  await ana.getByTestId('question-input').fill(anaText);
  await ana.getByTestId('question-send').click();
  await expect(ana.getByTestId('question-mine')).toContainText(anaText);

  await toTabs(bruno);
  await bruno.getByTestId('tab-home').click();
  await bruno.getByTestId('home-question').click();
  await expect(bruno.getByTestId('question-partner-answered')).toBeVisible();
  await expect(bruno.getByText(anaText)).toHaveCount(0);

  await bruno.getByTestId('question-input').fill(brunoText);
  await bruno.getByTestId('question-send').click();
  await expect(bruno.getByTestId('question-partner')).toContainText(anaText);
  await expect(ana.getByTestId('question-partner')).toContainText(brunoText);
});

test('decidir juntos: votos diferentes e o mesmo sorteio nos dois', async () => {
  const question = `Onde vamos no domingo? ${stamp()}`;
  await openUs(ana, 'polls');
  await ana.getByTestId('polls-new').click();
  await ana.getByTestId('poll-question').fill(question);
  await ana.getByTestId('poll-option-input-0').fill('Parque');
  await ana.getByTestId('poll-option-input-1').fill('Museu');
  await ana.getByTestId('poll-create').click();
  await ana.getByTestId('poll-option-0').click();

  await openUs(bruno, 'polls');
  await bruno.getByText(question).click();
  await bruno.getByTestId('poll-option-1').click();

  await expect(ana.getByTestId('poll-tie')).toBeVisible();
  await expect(bruno.getByTestId('poll-tie')).toBeVisible();
  await ana.getByTestId('poll-draw').click();
  const anaResult = ana.getByTestId('poll-result');
  await expect(anaResult).toBeVisible();
  const winner = (await anaResult.textContent())?.includes('Parque') ? 'Parque' : 'Museu';
  await expect(bruno.getByTestId('poll-result')).toContainText(winner);
});

test('fazer juntos: os dois curtem a mesma ideia, Ana agenda e o programa aparece na agenda do Bruno', async () => {
  for (const page of [ana, bruno]) {
    await openUs(page, 'ideas');
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await page.getByTestId(`idea-${IDEA}`).click();
    await page.getByTestId('idea-like-toggle').click();
    await expect(page.getByRole('button', { name: 'Tirar a curtida' })).toBeVisible();
    await page.goBack();
  }

  await ana.getByRole('tab', { name: 'Planos' }).click();
  await ana.getByText(IDEA_TITLE).first().click();
  await expect(ana.getByTestId('plan-detail')).toBeVisible();
  await ana.getByTestId('plan-schedule-open').click();
  await ana.getByTestId('plan-time').fill('2130');
  await ana.getByTestId('plan-schedule-save').click();
  await expect(ana.getByTestId('plan-detail')).toContainText('21:30');

  await toTabs(bruno);
  await bruno.getByTestId('tab-calendar').click();
  await bruno.getByRole('tab', { name: 'Lista', exact: true }).click();
  await expect(bruno.getByTestId('calendar').getByText(IDEA_TITLE).first()).toBeVisible();
});

test('recados e "o que saber": o recado aparece no Início do par e o cartão abre sem internet', async () => {
  const note = `Te espero para o jantar ${stamp()}`;
  await openUs(ana, 'notes');
  await ana.getByTestId('notes-new').click();
  await ana.getByTestId('note-text').fill(note);
  await ana.getByTestId('note-save').click();
  await expect(ana.getByText(note)).toBeVisible();

  await toTabs(bruno);
  await bruno.getByTestId('tab-home').click();
  await expect(bruno.getByTestId('home-last-note')).toContainText(note);

  await openUs(bruno, 'know');
  await expect(bruno.getByText('Cappuccino sem açúcar')).toBeVisible();
  await bruno.goBack();
  await brunoContext.setOffline(true);
  await bruno.getByTestId('us-know').click();
  await expect(bruno.getByText('Cappuccino sem açúcar')).toBeVisible();
  await brunoContext.setOffline(false);
});

test('sem erros no console', () => {
  expect(errors).toEqual([]);
});
