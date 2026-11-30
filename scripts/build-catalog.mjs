// Gera a migração com o conteúdo dos catálogos (perguntas do dia e ideias de programas) a partir de
// supabase/catalog/*.json. Rodar: npm run catalog:build. Com --check, só confere se a migração está em dia.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogDir = join(root, 'supabase', 'catalog');
const out = join(root, 'supabase', 'migrations', '20261130000200_catalogo_conteudo.sql');

/** Ordem dos temas no rodízio: a pergunta 1 é do primeiro tema, a 2 do segundo, e assim por diante. */
const THEMES = ['memories', 'daily', 'feelings', 'dreams', 'us', 'gratitude'];

const literal = (value) => `'${String(value).replace(/'/g, "''")}'`;
const json = (value) => `${literal(JSON.stringify(value))}::jsonb`;

export function buildCatalogSql() {
  const questions = JSON.parse(readFileSync(join(catalogDir, 'perguntas.json'), 'utf8'));
  const ideas = JSON.parse(readFileSync(join(catalogDir, 'ideias.json'), 'utf8'));

  const perTheme = THEMES.map((theme) => questions[theme] ?? []);
  const size = perTheme[0].length;
  if (perTheme.some((list) => list.length !== size)) throw new Error('cada tema precisa do mesmo número de perguntas');
  const questionRows = [];
  for (let i = 0; i < size; i++) {
    THEMES.forEach((theme, t) => {
      questionRows.push(`  (${i * THEMES.length + t + 1}, ${literal(theme)}, ${json({ 'pt-BR': perTheme[t][i] })})`);
    });
  }

  const ideaRows = [...ideas]
    .sort((a, b) => a.id - b.id)
    .map(
      (idea) =>
        `  (${idea.id}, ${json({ 'pt-BR': { title: idea.title, why: idea.why, how: idea.how } })}, ${literal(idea.duration)}, ` +
        `${literal(idea.energy)}, ${literal(idea.place)}, ${literal(idea.cost)}, ${idea.premium ? 'true' : 'false'})`,
    );

  return [
    '-- Gerado por scripts/build-catalog.mjs a partir de supabase/catalog/*.json. Não editar à mão.',
    '',
    'insert into public.questions (id, theme, texts) values',
    `${questionRows.join(',\n')}`,
    'on conflict (id) do update set theme = excluded.theme, texts = excluded.texts;',
    '',
    'insert into public.idea_cards (id, content, duration, energy, place, cost, premium) values',
    `${ideaRows.join(',\n')}`,
    'on conflict (id) do update set content = excluded.content, duration = excluded.duration, energy = excluded.energy,',
    '  place = excluded.place, cost = excluded.cost, premium = excluded.premium;',
    '',
  ].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sql = buildCatalogSql();
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = readFileSync(out, 'utf8');
    } catch {
      current = '';
    }
    if (current !== sql) {
      console.error('a migração do catálogo está desatualizada: rode npm run catalog:build');
      process.exit(1);
    }
    console.log('catálogo em dia');
  } else {
    writeFileSync(out, sql);
    console.log(`gerado ${out}`);
  }
}
