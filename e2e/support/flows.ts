import { expect, type Page } from '@playwright/test';

const MAIL_URL = 'http://127.0.0.1:54324';

export const uniqueEmail = (name: string) =>
  `${name.toLowerCase()}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@exemplo.com`;

/** Último código de 6 dígitos que chegou na caixa local para `email`. */
export async function latestCode(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAIL_URL}/messages?to=${encodeURIComponent(email)}`);
    const messages = (await res.json()) as { text: string }[];
    const code = messages.at(-1)?.text.match(/\b\d{6}\b/)?.[0];
    if (code) return code;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`nenhum código chegou para ${email}`);
}

/** Da tela de e-mail até o código digitado. */
export async function signInWithEmail(page: Page, email: string) {
  await page.getByTestId('email-input').fill(email);
  await page.getByTestId('email-submit').click();
  await expect(page.getByText('Confira seu e-mail')).toBeVisible();
  await page.getByLabel('Código de 6 dígitos').fill(await latestCode(email));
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
