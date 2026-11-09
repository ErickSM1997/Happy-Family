import { expect, type Page, test } from '@playwright/test';

import { collectErrors, signInExisting } from './support/flows';

/** Capturas das telas da Fase 2 (casal de exemplo), em largura de celular, nos temas claro e escuro. */
const MERCADO = '11000000-0000-4000-8000-000000000001';

for (const scheme of ['light', 'dark'] as const) {
  test(`capturas da Fase 2 (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    const errors = collectErrors(page);
    let n = 0;
    const shot = async (name: string, fullPage = false) => {
      await page.waitForTimeout(700);
      await page.screenshot({ path: `e2e/screenshots/fase-2/${scheme}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage });
    };
    const back = async () => {
      await page.goBack();
      await page.waitForTimeout(400);
    };
    const tabs = async (p: Page) => {
      for (let i = 0; i < 5 && !(await p.getByTestId('tab-home').isVisible()); i++) await back();
    };

    await signInExisting(page, 'ana@exemplo.com');
    await page.waitForTimeout(2_000);
    await shot('inicio', true);
    await page.getByTestId('quick-create').click();
    await shot('criar');
    await page.getByTestId('create-item').click();
    await shot('criar-item-escolher-lista');
    await tabs(page);

    // Agenda.
    await page.getByTestId('tab-calendar').click();
    await shot('agenda-mes', true);
    await page.getByRole('tab', { name: 'Semana' }).click();
    await shot('agenda-semana', true);
    await page.getByRole('tab', { name: 'Lista', exact: true }).click();
    await shot('agenda-lista', true);
    await page.getByTestId('calendar').getByText('Jantar no restaurante novo').first().click();
    await expect(page.getByTestId('event-detail')).toBeVisible();
    await shot('evento-detalhe');
    await page.getByTestId('event-edit').click();
    await shot('evento-editar', true);
    await page.getByTestId('event-new-category').click();
    await shot('categoria-nova');
    await tabs(page);
    await page.getByTestId('tab-calendar').click();
    await page.getByTestId('quick-create').click();
    await page.getByRole('radio', { name: 'Toda semana' }).click();
    await page.getByTestId('event-start-date').click();
    await shot('evento-novo-repeticao', true);
    await tabs(page);

    // Afazeres.
    await page.getByTestId('tab-todo').click();
    await page.getByRole('tab', { name: 'Tarefas' }).click();
    await page.getByTestId('tasks-toggle-done').click();
    await shot('tarefas', true);
    await page.getByText('Comprar ração do Pipoca').click();
    await shot('tarefa-detalhe');
    await page.getByTestId('task-edit').click();
    await shot('tarefa-editar');
    await tabs(page);
    await page.getByTestId('tab-todo').click();
    await page.getByRole('tab', { name: 'Listas' }).click();
    await shot('listas');
    await page.getByTestId(`list-card-${MERCADO}`).click();
    await shot('lista-mercado');
    await page.getByText('Arroz').click();
    await shot('lista-item');
    await back();
    await page.getByTestId('list-edit').click();
    await shot('lista-editar', true);
    await tabs(page);

    // Ajustes da fase.
    await page.getByTestId('tab-more').click();
    await page.getByTestId('more-profile').click();
    await page.getByTestId('settings-notifications').click();
    await shot('ajustes-notificacoes', true);
    await back();
    await page.getByTestId('settings-distance').click();
    await shot('ajustes-distancia', true);

    expect(errors).toEqual([]);
    await context.close();
  });
}
