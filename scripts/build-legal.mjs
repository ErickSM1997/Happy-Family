// Gera as páginas web/termos e web/privacidade a partir de docs/legal/*.md (a fonte para revisão jurídica).
// Uso: npm run web:build
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { marked } from 'marked';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PAGES = [
  { source: 'docs/legal/termos.md', target: 'web/termos/index.html', title: 'Termos de uso' },
  { source: 'docs/legal/privacidade.md', target: 'web/privacidade/index.html', title: 'Política de privacidade' },
];

const page = (title, body) => `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>${title} · [NOME DO APP]</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    <main>
${body}
      <footer class="muted">
        <a href="/termos/">Termos de uso</a>
        <a href="/privacidade/">Política de privacidade</a>
      </footer>
    </main>
  </body>
</html>
`;

for (const { source, target, title } of PAGES) {
  const html = marked.parse(readFileSync(join(root, source), 'utf8'), { gfm: true });
  const out = join(root, target);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(title, html));
  console.log(`› ${target}`);
}
