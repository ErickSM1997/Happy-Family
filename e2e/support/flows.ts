import { expect, type Page } from '@playwright/test';

const MAIL_URL = 'http://127.0.0.1:54324';

export const uniqueEmail = (name: string) =>
  `${name.toLowerCase()}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@exemplo.com`;

/** Último código de 6 dígitos que chegou na caixa local para `email`. */
async function mailbox(email: string): Promise<{ text: string }[]> {
  const res = await fetch(`${MAIL_URL}/messages?to=${encodeURIComponent(email)}`);
  return (await res.json()) as { text: string }[];
}

/** Código do último e-mail; com `after`, espera chegar um e-mail novo (contas fixas, como as do exemplo). */
export async function latestCode(email: string, after = 0): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const messages = await mailbox(email);
    const code = messages.length > after ? messages.at(-1)?.text.match(/\b\d{6}\b/)?.[0] : undefined;
    if (code) return code;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`nenhum código chegou para ${email}`);
}

/** Da tela de e-mail até o código digitado. */
export async function signInWithEmail(page: Page, email: string) {
  const before = (await mailbox(email)).length;
  await page.getByTestId('email-input').fill(email);
  // O Auth aceita um código por minuto por e-mail: em contas fixas, espera a vez e tenta de novo.
  // (Tentativas recusadas não mandam e-mail, então `before` continua valendo.)
  const sent = page.getByText('Confira seu e-mail');
  for (let attempt = 0; attempt < 16; attempt++) {
    await page.getByTestId('email-submit').click({ timeout: 5_000 }).catch(() => undefined);
    const ok = await sent
      .waitFor({ state: 'visible', timeout: 4_000 })
      .then(() => true)
      .catch(() => false);
    if (ok) break;
    await page.waitForTimeout(5_000);
  }
  await expect(sent).toBeVisible();
  await page.getByLabel('Código de 6 dígitos').fill(await latestCode(email, before));
}

/** Conta que já existe (ex.: Ana e Bruno do exemplo): da abertura até o Início. */
export async function signInExisting(page: Page, email: string) {
  await page.goto('/');
  await page.getByTestId('welcome-start').click();
  await signInWithEmail(page, email);
  await expect(page.getByTestId('home')).toBeVisible({ timeout: 20_000 });
}

export async function acceptConsent(page: Page) {
  await expect(page.getByTestId('consent-submit')).toBeVisible();
  for (const id of ['consent-terms', 'consent-privacy', 'consent-age']) await page.getByTestId(id).click();
  await page.getByTestId('consent-submit').click();
}

export async function fillProfile(page: Page, name: string) {
  await expect(page.getByTestId('profile-submit')).toBeVisible();
  await page.getByLabel('Seu nome').fill(name);
  await page.getByTestId('profile-submit').click();
}

/** Nova conta do começo ao fim do perfil. */
export async function signUp(page: Page, email: string, name: string, opts: { haveCode?: boolean } = {}) {
  await page.goto('/');
  await page.getByTestId(opts.haveCode ? 'welcome-have-code' : 'welcome-start').click();
  await signInWithEmail(page, email);
  await acceptConsent(page);
  await fillProfile(page, name);
}

/** Data de início: 14 de março de 2021 (ano → mês → dia). */
export async function pickStartDate(page: Page) {
  await expect(page.getByTestId('space-submit')).toBeVisible();
  await page.getByRole('button', { name: '2021', exact: true }).click();
  await page.getByRole('button', { name: 'março de 2021' }).click();
  await page.getByRole('button', { name: '14 de março de 2021' }).click();
  await page.getByTestId('space-submit').click();
}

/** Código de convite mostrado na tela (sem o espaço do meio). */
export async function readInviteCode(page: Page): Promise<string> {
  const code = page.getByTestId('invite-code');
  await expect(code).toHaveText(/^[A-Z0-9]{3} [A-Z0-9]{3}$/);
  return ((await code.textContent()) ?? '').replace(/\s/g, '');
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::/.test(m.text())) errors.push(m.text());
  });
  return errors;
}
