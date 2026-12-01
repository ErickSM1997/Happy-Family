import { expect, test } from '@playwright/test';

import { collectErrors, signInExisting } from './support/flows';

/** Capturas das telas da Fase 4 (Casa justa), em largura de celular, nos temas claro e escuro. */
for (const scheme of ['light', 'dark'] as const) {
  test(`capturas da Fase 4 (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    const errors = collectErrors(page);
    let n = 0;
    const shot = async (name: string, fullPage = false) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `e2e/screenshots/fase-4/${scheme}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage });
    };
    const back = async () => {
      await page.goBack();
      await page.waitForTimeout(400);
    };

    await signInExisting(page, 'ana@exemplo.com');
    await expect(page.getByTestId('balance-card')).toBeVisible();
    await shot('inicio-equilibrio');
    await page.getByTestId('balance-card').click();
    await shot('equilibrio-detalhe', true);
    await back();

    await page.getByTestId('quick-create').click();
    await shot('criar');
    await page.getByTestId('create-task').click();
    await page.getByTestId('task-title-input').fill('Faxina na cozinha');
    await page.getByText('Toda semana', { exact: true }).click();
    await shot('tarefa-peso-rodizio', true);
    await back();

    await page.getByTestId('quick-create').click();
    await page.getByTestId('create-log').click();
    await page.getByTestId('task-log-title').fill('Paguei o condomínio');
    await shot('eu-que-lembrei');
    await back();

    await page.getByTestId('tab-more').click();
    await shot('mais-nos', true);

    expect(errors).toEqual([]);
    await context.close();
  });
}
