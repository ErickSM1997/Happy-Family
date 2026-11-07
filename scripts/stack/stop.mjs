// Para a réplica local (serviços e Postgres). Os dados ficam em .stack/pg.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { paths } from './paths.mjs';

if (existsSync(paths.pidsFile)) {
  const pids = JSON.parse(readFileSync(paths.pidsFile, 'utf8'));
  for (const [name, pid] of Object.entries(pids)) {
    try {
      process.kill(pid, 'SIGTERM');
      console.log(`› ${name} parado`);
    } catch {
      // já estava parado
    }
  }
  rmSync(paths.pidsFile);
}

if (existsSync(join(paths.pgData, 'PG_VERSION'))) {
  const pgCtl = join(paths.pgBin, 'pg_ctl');
  const args = ['-D', paths.pgData, '-m', 'fast', '-w', 'stop'];
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  try {
    if (isRoot) execFileSync('runuser', ['-u', 'postgres', '--', pgCtl, ...args], { stdio: 'pipe' });
    else execFileSync(pgCtl, args, { stdio: 'pipe' });
    console.log('› Postgres parado');
  } catch {
    // já estava parado
  }
}
