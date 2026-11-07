// Serviço do PowerSync na réplica local: instalado sob demanda do npm em .stack/powersync
// (@powersync/service-image) e rodando com Node 24 (o serviço usa `using`, que o Node 22 não tem).
// Armazenamento dos "buckets" num banco à parte do mesmo Postgres local.
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { localKeys } from './keys.mjs';
import { paths, ports } from './paths.mjs';

export const SERVICE_VERSION = '1.28.1';
export const NODE24_VERSION = '24.22.2';
export const STORAGE_DB = 'powersync_storage';

const dir = paths.powersync;
const nodeMajor = Number(process.versions.node.split('.')[0]);

function installedVersion(pkg) {
  const file = join(dir, 'node_modules', pkg, 'package.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).version : null;
}

/** Instala (uma vez) o serviço e, se preciso, um Node 24 publicado no npm. */
export function ensurePowerSync({ log = console.log } = {}) {
  mkdirSync(dir, { recursive: true });
  const wanted = [`@powersync/service-image@${SERVICE_VERSION}`];
  if (nodeMajor < 24) wanted.push(`node-linux-x64@${NODE24_VERSION}`);
  const missing = wanted.filter((spec) => {
    const at = spec.lastIndexOf('@');
    return installedVersion(spec.slice(0, at)) !== spec.slice(at + 1);
  });
  if (missing.length === 0) return;
  log(`instalando ${missing.join(', ')}…`);
  if (!existsSync(join(dir, 'package.json'))) {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'powersync-local', private: true }, null, 2));
  }
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--prefix', dir, ...missing], { stdio: 'inherit' });
}

export function powersyncCommand() {
  const node = nodeMajor >= 24 ? process.execPath : join(dir, 'node_modules', 'node-linux-x64', 'bin', 'node');
  const entry = join(dir, 'node_modules', '@powersync', 'service-image', 'lib', 'entry.js');
  return { command: node, args: [entry, 'start', '-r', 'unified', '-c', join(dir, 'config.yaml')], cwd: dir };
}

/** Configuração do serviço apontando para o Postgres, o Auth (HS256) e as regras do repositório. */
export function writePowerSyncConfig() {
  const k = Buffer.from(localKeys().jwtSecret).toString('base64url');
  const yaml = `# Gerado por scripts/stack/powersync.mjs (réplica local). Não editar.
replication:
  connections:
    - type: postgresql
      uri: postgresql://powersync_role:powersync-local@127.0.0.1:${ports.db}/postgres
      sslmode: disable
storage:
  type: postgresql
  uri: postgresql://powersync_storage_user:powersync-storage-local@127.0.0.1:${ports.db}/${STORAGE_DB}
  sslmode: disable
port: ${ports.powersync}
sync_config:
  path: ${paths.syncConfig}
client_auth:
  audience: ['authenticated']
  jwks:
    keys:
      - kty: oct
        alg: HS256
        k: ${k}
telemetry:
  disable_telemetry_sharing: true
system:
  logging:
    level: warn
`;
  writeFileSync(join(dir, 'config.yaml'), yaml);
}
