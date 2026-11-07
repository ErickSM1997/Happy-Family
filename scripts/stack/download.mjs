// Baixa os binários da réplica local do Supabase para .stack/bin (uma vez só).
// Postgres vem do pacote npm embedded-postgres; Auth e PostgREST vêm das releases no GitHub.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { paths } from './paths.mjs';

export const AUTH_VERSION = 'v2.197.0';
export const POSTGREST_VERSION = 'v13.0.8';

const DOWNLOADS = [
  {
    name: 'auth',
    check: join(paths.bin, 'auth', 'auth'),
    url: `https://github.com/supabase/auth/releases/download/${AUTH_VERSION}/auth-${AUTH_VERSION}-x86.tar.gz`,
    dir: join(paths.bin, 'auth'),
    tarFlags: 'xzf',
  },
  {
    name: 'postgrest',
    check: join(paths.bin, 'postgrest'),
    url: `https://github.com/PostgREST/postgrest/releases/download/${POSTGREST_VERSION}/postgrest-${POSTGREST_VERSION}-linux-static-x86-64.tar.xz`,
    dir: paths.bin,
    tarFlags: 'xJf',
  },
];

export function ensureBinaries({ log = console.log } = {}) {
  mkdirSync(paths.bin, { recursive: true });
  for (const d of DOWNLOADS) {
    if (existsSync(d.check)) continue;
    log(`baixando ${d.name}…`);
    mkdirSync(d.dir, { recursive: true });
    const archive = join(paths.bin, `${d.name}.download`);
    // curl respeita o proxy do ambiente (HTTPS_PROXY); o fetch do Node não.
    execFileSync('curl', ['-fsSL', '--retry', '3', '-o', archive, d.url], { stdio: 'inherit' });
    execFileSync('tar', [d.tarFlags, archive, '-C', d.dir], { stdio: 'inherit' });
    rmSync(archive);
    if (!existsSync(d.check)) throw new Error(`${d.name}: binário não encontrado em ${d.check}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  ensureBinaries();
  console.log('binários prontos em', paths.bin);
}
