import { expect, type Page, test } from '@playwright/test';

import { collectErrors, signInExisting } from './support/flows';

/** Capturas das telas da Fase 3 (casal de exemplo), em largura de celular, nos temas claro e escuro. */
const STORY = 'f2000000-0000-4000-8000-000000000002';
const CLOSED_POLL = 'Filme ou série no sábado?';

for (const scheme of ['light', 'dark'] as const) {
  test(`capturas da Fase 3 (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    const errors = collectErrors(page);
    let n = 0;
    const shot = async (name: string, fullPage = false) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `e2e/screenshots/fase-3/${scheme}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage });
    };
    const back = async () => {
      await page.goBack();
      await page.waitForTimeout(400);
    };
    const us = async (p: Page, row?: string) => {
      for (let i = 0; i < 6 && !(await p.getByTestId('tab-home').isVisible()); i++) await back();
      await p.getByTestId('tab-us').click();
      if (row) await p.getByTestId(`us-${row}`).click();
    };

    await signInExisting(page, 'ana@exemplo.com');
    await page.waitForTimeout(2_000);
    await shot('inicio', true);

    await us(page);
    await shot('nos', true);
    await page.getByTestId('quick-create').click();
    await shot('nos-criar');
    await back();

    await page.getByTestId('us-tab').getByTestId('home-question').click();
    await expect(page.getByTestId('question-screen')).toBeVisible();
    await shot('pergunta-do-dia', true);
    await page.getByTestId('question-history').click();
    await shot('pergunta-historico', true);

    await us(page, 'polls');
    await shot('enquetes');
    await page.getByText(CLOSED_POLL).click();
    await shot('enquete-resultado');
    await back();
    await page.getByTestId('polls-new').click();
    await shot('enquete-nova');

    await us(page, 'ideas');
    await shot('ideias-deslizar');
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await shot('ideias-catalogo', true);
    await page.getByTestId('idea-1').click();
    await shot('ideia-detalhe');
    await back();
    await page.getByRole('tab', { name: 'Planos' }).click();
    await shot('ideias-planos', true);
    await page.getByText('Noite de massa caseira').first().click();
    await shot('plano-detalhe');

    await us(page, 'notes');
    await shot('recados', true);
    await page.getByTestId('notes-new').click();
    await shot('recado-novo');

    await us(page, 'stories');
    await shot('historias', true);
    await page.getByTestId(`story-${STORY}`).click();
    await shot('historia-detalhe', true);
    await page.getByRole('button', { name: 'Editar' }).click();
    await shot('historia-editar', true);

    await us(page, 'know');
    await shot('o-que-saber');
    await page.getByRole('tab', { name: 'Sobre mim' }).click();
    await shot('o-que-saber-meu');
    await page.getByTestId('know-edit').click();
    await shot('o-que-saber-editar', true);

    for (let i = 0; i < 6 && !(await page.getByTestId('tab-home').isVisible()); i++) await back();
    await page.getByTestId('tab-more').click();
    await page.getByTestId('more-profile').click();
    await page.getByText('Notificações').click();
    await shot('ajustes-avisos', true);

    expect(errors).toEqual([]);
    await context.close();
  });
}
