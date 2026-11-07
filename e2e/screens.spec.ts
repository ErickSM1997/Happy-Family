import { expect, type Page, test } from '@playwright/test';

import { acceptConsent, collectErrors, latestCode, readInviteCode, signUp, uniqueEmail } from './support/flows';

/** Capturas de todas as telas da Fase 1, em largura de celular, no tema claro e no escuro. */
for (const scheme of ['light', 'dark'] as const) {
  test(`capturas de todas as telas (${scheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    const errors = collectErrors(page);
    let n = 0;
    const shot = async (name: string, target: Page = page) => {
      await target.waitForTimeout(700);
      await target.screenshot({ path: `e2e/screenshots/${scheme}/${String(++n).padStart(2, '0')}-${name}.png` });
    };
    const visible = (text: string | RegExp) => page.getByText(text).filter({ visible: true });

    // Boas-vindas.
    await page.goto('/');
    await expect(page.getByTestId('welcome-start')).toBeVisible();
    await shot('boas-vindas-1');
    for (const i of [2, 3, 4]) {
      await page.getByRole('button', { name: `${i} de 4` }).click();
      await shot(`boas-vindas-${i}`);
    }

    // E-mail e código.
    const email = uniqueEmail(`tela-${scheme}`);
    await page.getByTestId('welcome-start').click();
    await page.getByTestId('email-input').fill('ana@exemplo');
    await page.getByTestId('email-submit').click();
    await shot('email-erro');
    await page.getByTestId('email-input').fill(email);
    await page.getByTestId('email-submit').click();
    await expect(visible('Confira seu e-mail')).toBeVisible();
    await shot('codigo');
    await page.getByLabel('Código de 6 dígitos').fill('000000');
    await expect(page.getByTestId('code-error')).toBeVisible();
    await shot('codigo-erro');
    await page.getByLabel('Código de 6 dígitos').fill(await latestCode(email));

    // Consentimento e perfil.
    await expect(page.getByTestId('consent-submit')).toBeVisible();
    await shot('consentimento');
    await acceptConsent(page);
    await expect(page.getByTestId('profile-submit')).toBeVisible();
    await shot('perfil');
    await page.getByLabel('Seu nome').fill('Ana');
    await page.getByRole('radio', { name: 'Ela/dela' }).click();
    await page.getByLabel('Dia').fill('21');
    await page.getByLabel('Mês').fill('08');
    await page.getByLabel('Ano').fill('1993');
    await shot('perfil-preenchido');
    await page.getByTestId('profile-submit').click();

    // Espaço: ano → mês → dia.
    await expect(page.getByTestId('space-submit')).toBeVisible();
    await shot('espaco-ano');
    await page.getByRole('button', { name: 'Anos 2010' }).click();
    await page.getByRole('button', { name: '2016', exact: true }).click();
    await shot('espaco-mes');
    await page.getByRole('button', { name: 'fevereiro de 2016' }).click();
    await shot('espaco-dia');
    await page.getByRole('button', { name: '29 de fevereiro de 2016' }).click();
    await shot('espaco-escolhido');
    await page.getByTestId('space-submit').click();

    // Convite.
    const code = await readInviteCode(page);
    await shot('convite');
    await page.getByRole('button', { name: 'Mostrar QR code' }).click();
    await shot('convite-qr');
    await page.getByTestId('invite-later').click();

    // Início solo, Mais e ajustes.
    await expect(page.getByTestId('solo-card')).toBeVisible();
    await shot('inicio-solo');
    await page.getByTestId('tab-more').click();
    await shot('mais');
    await page.getByTestId('more-profile').click();
    await expect(visible('Vocês dois')).toBeVisible();
    await shot('perfil-e-ajustes-solo');
    await page.getByRole('button', { name: 'Editar perfil' }).filter({ visible: true }).click();
    await shot('editar-perfil');
    await page.getByRole('button', { name: 'Voltar' }).filter({ visible: true }).click();
    await page.getByRole('button', { name: 'Como você entra' }).filter({ visible: true }).click();
    await shot('como-voce-entra');
    await page.getByRole('button', { name: 'Trocar e-mail' }).filter({ visible: true }).click();
    await shot('trocar-email');
    await page.getByRole('button', { name: 'Voltar' }).filter({ visible: true }).click();
    await page.getByRole('button', { name: /Idioma do app/ }).filter({ visible: true }).click();
    await shot('idioma');
    await page.getByRole('button', { name: 'Voltar' }).filter({ visible: true }).click();
    await page.getByRole('button', { name: /Data de início/ }).filter({ visible: true }).click();
    await shot('data-de-inicio');
    await page.getByRole('button', { name: 'Voltar' }).filter({ visible: true }).click();
    await page.getByRole('button', { name: 'Entrar com um código' }).filter({ visible: true }).click();
    await shot('entrar-com-codigo');
    await page.getByRole('button', { name: 'Voltar' }).filter({ visible: true }).click();

    // Sem internet.
    await context.setOffline(true);
    await expect(visible('Sem internet. Tudo fica salvo e sincroniza quando a conexão voltar.')).toBeVisible();
    await shot('sem-internet');
    await context.setOffline(false);

    // O par entra: celebração e telas do casal (no aparelho do par).
    const partner = await (await browser.newContext({ colorScheme: scheme })).newPage();
    await signUp(partner, uniqueEmail(`par-${scheme}`), 'Bruno', { haveCode: true });
    await partner.getByTestId('join-input').fill(code);
    await shot('entrar-com-codigo-preenchido', partner);
    await partner.getByTestId('join-submit').click();
    await expect(partner.getByTestId('connected')).toBeVisible();
    await partner.waitForTimeout(1200);
    await shot('conectados', partner);
    await partner.getByTestId('connected-cta').click();
    await expect(partner.getByTestId('home-greeting')).toHaveText('Oi, Bruno');
    await shot('inicio-casal', partner);
    await partner.getByTestId('tab-more').click();
    await partner.getByTestId('more-profile').click();
    await expect(partner.getByText('Conectado com Ana').filter({ visible: true })).toBeVisible();
    await shot('perfil-e-ajustes-casal', partner);

    expect(errors).toEqual([]);
  });
}
