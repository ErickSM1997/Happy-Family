import { expect, test } from '@playwright/test';

import {
  acceptConsent,
  collectErrors,
  fillProfile,
  latestCode,
  pickStartDate,
  readInviteCode,
  signInWithEmail,
  signUp,
  uniqueEmail,
} from './support/flows';

const DAYS = /^\d{1,3}(\.\d{3})*$/;

test('Ana convida, Bruno entra com o código digitado de qualquer jeito, os dois se veem', async ({ browser }) => {
  const ana = await (await browser.newContext({ colorScheme: 'dark' })).newPage();
  const bruno = await (await browser.newContext({ colorScheme: 'light' })).newPage();
  const errors = [...collectErrors(ana), ...collectErrors(bruno)];

  // Ana: conta, espaço, convite e "Convidar depois".
  await signUp(ana, uniqueEmail('ana'), 'Ana');
  await pickStartDate(ana);
  const code = await readInviteCode(ana);
  await ana.getByTestId('invite-later').click();
  await expect(ana.getByTestId('home')).toBeVisible();
  await expect(ana.getByTestId('solo-card')).toBeVisible();

  // Ana volta para o convite e deixa a tela aberta.
  await ana.getByTestId('home-invite').click();
  await expect(ana.getByTestId('invite-code')).toHaveText(`${code.slice(0, 3)} ${code.slice(3)}`);

  // Bruno: "Tenho um código de convite", conta e código em minúsculas com espaço.
  await signUp(bruno, uniqueEmail('bruno'), 'Bruno', { haveCode: true });
  await bruno.getByTestId('join-input').fill(` ${code.slice(0, 3).toLowerCase()} ${code.slice(3).toLowerCase()} `);
  await bruno.getByTestId('join-submit').click();
  await expect(bruno.getByTestId('connected')).toBeVisible();
  await expect(bruno.getByText(/você e Ana/)).toBeVisible();

  // A tela de convite da Ana muda sozinha para a celebração.
  await expect(ana.getByTestId('connected')).toBeVisible({ timeout: 20_000 });
  await expect(ana.getByText(/você e Bruno/)).toBeVisible();

  // Início dos dois: os dois nomes e o mesmo número de dias.
  await ana.getByTestId('connected-cta').click();
  await bruno.getByTestId('connected-cta').click();
  await expect(ana.getByTestId('home-greeting')).toHaveText('Oi, Ana');
  await expect(bruno.getByTestId('home-greeting')).toHaveText('Oi, Bruno');
  await expect(ana.getByLabel(/Ana e Bruno/)).toBeVisible();
  await expect(bruno.getByLabel(/Bruno e Ana/)).toBeVisible();
  const anaDays = await ana.getByTestId('days-number').textContent();
  const brunoDays = await bruno.getByTestId('days-number').textContent();
  expect(anaDays).toMatch(DAYS);
  expect(brunoDays).toBe(anaDays);

  // Perfil mostra com quem cada um está conectado.
  await bruno.getByTestId('tab-more').click();
  await bruno.getByTestId('more-profile').click();
  await expect(bruno.getByText('Conectado com Ana')).toBeVisible();

  expect(errors).toEqual([]);
});

test('Link de convite: quem ainda não tem conta entra e cai direto no aceite', async ({ browser }) => {
  const carla = await (await browser.newContext()).newPage();
  const dani = await (await browser.newContext()).newPage();
  const errors = [...collectErrors(carla), ...collectErrors(dani)];

  await signUp(carla, uniqueEmail('carla'), 'Carla');
  await pickStartDate(carla);
  const code = await readInviteCode(carla);

  // Dani abre o link sem ter conta.
  await dani.goto(`/c/${code}`);
  await dani.getByTestId('welcome-start').click();
  await signInWithEmail(dani, uniqueEmail('dani'));
  await acceptConsent(dani);
  await fillProfile(dani, 'Dani');
  await expect(dani.getByText(`Recebemos o código ${code.slice(0, 3)} ${code.slice(3)} pelo link.`)).toBeVisible();
  await expect(dani.getByTestId('join-input')).toHaveValue(`${code.slice(0, 3)} ${code.slice(3)}`);
  await dani.getByTestId('join-submit').click();
  await expect(dani.getByTestId('connected')).toBeVisible();
  await expect(dani.getByText(/você e Carla/)).toBeVisible();

  expect(errors).toEqual([]);
});

test('Sem internet na verificação do código: mensagem humana e "Tentar de novo" funciona ao voltar', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = uniqueEmail('eva');

  await page.goto('/');
  await page.getByTestId('welcome-start').click();
  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('email-submit').click();
  await expect(page.getByText('Confira seu e-mail')).toBeVisible();
  const code = await latestCode(email);

  await context.setOffline(true);
  await page.getByLabel('Código de 6 dígitos').fill(code);
  await expect(page.getByText('Sem internet agora. Confira a conexão e tente de novo.')).toBeVisible();
  // A faixa existe em cada tela da pilha; a da tela atual é a visível.
  await expect(
    page.getByText('Sem internet. Tudo fica salvo e sincroniza quando a conexão voltar.').filter({ visible: true }),
  ).toBeVisible();

  await context.setOffline(false);
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByTestId('consent-submit')).toBeVisible();
});
