// Gera supabase/functions/_shared/messages.ts a partir de src/locales/<idioma>/push.json, para a
// Edge Function de envio usar os mesmos arquivos de tradução do app. Rodar: npm run push:messages
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const localesDir = join(root, 'src', 'locales');
const out = join(root, 'supabase', 'functions', '_shared', 'messages.ts');

export function buildMessages() {
  const messages = {};
  const langs = readdirSync(localesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const lang of langs) {
    messages[lang] = JSON.parse(readFileSync(join(localesDir, lang, 'push.json'), 'utf8'));
  }
  return (
    '// Gerado por scripts/build-push-messages.mjs a partir de src/locales/*/push.json. Não editar à mão.\n' +
    `export const MESSAGES: Record<string, Record<string, unknown>> = ${JSON.stringify(messages, null, 2)};\n`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(out, buildMessages());
  console.log(`gerado ${out}`);
}
