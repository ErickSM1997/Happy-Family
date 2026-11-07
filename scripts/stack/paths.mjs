import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const stack = join(root, '.stack');

export const paths = {
  root,
  stack,
  bin: join(stack, 'bin'),
  pgData: join(stack, 'pg'),
  logs: join(stack, 'logs'),
  envFile: join(stack, 'env.json'),
  pidsFile: join(stack, 'pids.json'),
  mailStore: join(stack, 'mail.jsonl'),
  migrations: join(root, 'supabase', 'migrations'),
  seed: join(root, 'supabase', 'seed.sql'),
  templates: join(root, 'supabase', 'templates'),
  bootstrapSql: join(root, 'scripts', 'stack', 'bootstrap.sql'),
  powersync: join(stack, 'powersync'),
  syncConfig: join(root, 'powersync', 'sync-config.yaml'),
  pgBin: join(root, 'node_modules', '@embedded-postgres', 'linux-x64', 'native', 'bin'),
};

export const ports = {
  db: 54322,
  gateway: 54321,
  auth: 9999,
  rest: 3000,
  smtp: 2500,
  mailHttp: 54324,
  powersync: 8090,
};
