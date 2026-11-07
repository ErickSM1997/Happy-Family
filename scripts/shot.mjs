// Captura uma rota do app na web em largura de celular, nos temas claro e escuro.
// Uso: node scripts/shot.mjs <rota> <pasta-de-saída> [escala]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { chromium } from 'playwright';

const [route = '/', outDir = 'e2e/screenshots', scale = '1'] = process.argv.slice(2);
const base = process.env.APP_URL ?? 'http://localhost:8081';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
for (const scheme of ['light', 'dark']) {
  const context = await browser.newContext({
    viewport: { width: 390, height: Number(process.env.SHOT_HEIGHT ?? 844) },
    deviceScaleFactor: Number(scale),
    colorScheme: scheme,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base + route, { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForTimeout(1500);
  const name = route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
  const file = join(outDir, `${name}-${scheme}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(file, errors.length ? `erros: ${errors.slice(0, 3).join(' | ')}` : 'sem erros');
  await context.close();
}
await browser.close();
