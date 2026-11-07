// Sobe a réplica local do Supabase: Postgres, Auth, PostgREST, caixa de e-mail, gateway e PowerSync.
// Uso: npm run stack:start            (idempotente: só sobe o que estiver parado)
//      npm run stack:start -- --reset (apaga o banco e os e-mails e começa do zero)
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import pg from 'pg';

import { ensureBinaries } from './download.mjs';
import { DB_PASSWORDS, localKeys } from './keys.mjs';
import { paths, ports } from './paths.mjs';
import { ensurePowerSync, powersyncCommand, STORAGE_DB, writePowerSyncConfig } from './powersync.mjs';

const reset = process.argv.includes('--reset');
const keys = localKeys();
const gatewayUrl = `http://127.0.0.1:${ports.gateway}`;
const mailUrl = `http://127.0.0.1:${ports.mailHttp}`;
const powersyncUrl = `http://127.0.0.1:${ports.powersync}`;
const dbUrl = `postgresql://postgres@127.0.0.1:${ports.db}/postgres`;
const log = (msg) => console.log(`› ${msg}`);

const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;

/** Postgres não roda como root: nesse caso usa o usuário do sistema "postgres". */
function runAsDbUser(binary, args) {
  const cmd = join(paths.pgBin, binary);
  if (isRoot) return execFileSync('runuser', ['-u', 'postgres', '--', cmd, ...args], { stdio: 'pipe' });
  return execFileSync(cmd, args, { stdio: 'pipe' });
}

function postgresRunning() {
  if (!existsSync(join(paths.pgData, 'PG_VERSION'))) return false;
  try {
    runAsDbUser('pg_ctl', ['-D', paths.pgData, 'status']);
    return true;
  } catch {
    return false;
  }
}

function stopPostgres() {
  if (postgresRunning()) runAsDbUser('pg_ctl', ['-D', paths.pgData, '-m', 'fast', '-w', 'stop']);
}

async function isUp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitFor(name, url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isUp(url)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${name} não respondeu em ${url} (veja .stack/logs/${name}.log)`);
}

function spawnDetached(name, command, args, { env = {}, cwd = paths.root } = {}) {
  const out = openSync(join(paths.logs, `${name}.log`), 'a');
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  return child.pid;
}

async function withDb(fn) {
  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function startPostgres() {
  if (reset) {
    // O PowerSync guarda o ponto da replicação no banco que vai ser apagado: sobe de novo do zero.
    const pids = existsSync(paths.pidsFile) ? JSON.parse(readFileSync(paths.pidsFile, 'utf8')) : {};
    if (pids.powersync) {
      try {
        process.kill(pids.powersync, 'SIGTERM');
      } catch {
        // já estava parado
      }
      delete pids.powersync;
      writeFileSync(paths.pidsFile, JSON.stringify(pids, null, 2));
    }
    stopPostgres();
    rmSync(paths.pgData, { recursive: true, force: true });
    rmSync(paths.mailStore, { force: true });
  }
  const fresh = !existsSync(join(paths.pgData, 'PG_VERSION'));
  if (fresh) {
    log('criando o banco local…');
    mkdirSync(paths.pgData, { recursive: true });
    if (isRoot) execFileSync('chown', ['-R', 'postgres:postgres', paths.pgData]);
    runAsDbUser('initdb', ['-D', paths.pgData, '-U', 'postgres', '--auth=trust', '--encoding=UTF8', '--locale=C.UTF-8']);
  }
  if (!postgresRunning()) {
    const options = [
      `-p ${ports.db}`,
      '-c listen_addresses=127.0.0.1',
      '-c unix_socket_directories=/tmp',
      '-c wal_level=logical',
      '-c timezone=UTC',
    ].join(' ');
    runAsDbUser('pg_ctl', ['-D', paths.pgData, '-l', join(paths.pgData, 'server.log'), '-w', '-o', options, 'start']);
  }
  return fresh;
}

const authEnv = {
  GOTRUE_API_HOST: '127.0.0.1',
  GOTRUE_API_PORT: String(ports.auth),
  PORT: String(ports.auth),
  API_EXTERNAL_URL: `${gatewayUrl}/auth/v1`,
  GOTRUE_DB_DRIVER: 'postgres',
  GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${DB_PASSWORDS.supabase_auth_admin}@127.0.0.1:${ports.db}/postgres`,
  GOTRUE_DB_NAMESPACE: 'auth',
  GOTRUE_DB_MIGRATIONS_PATH: join(paths.bin, 'auth', 'migrations'),
  GOTRUE_SITE_URL: 'http://localhost:8081',
  GOTRUE_URI_ALLOW_LIST: 'http://localhost:8081/**,appcasal://**',
  GOTRUE_DISABLE_SIGNUP: 'false',
  GOTRUE_JWT_SECRET: keys.jwtSecret,
  GOTRUE_JWT_EXP: '3600',
  GOTRUE_JWT_AUD: 'authenticated',
  GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
  GOTRUE_JWT_ADMIN_ROLES: 'service_role',
  GOTRUE_JWT_ISSUER: `${gatewayUrl}/auth/v1`,
  GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
  GOTRUE_EXTERNAL_PHONE_ENABLED: 'false',
  GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED: 'false',
  GOTRUE_MAILER_AUTOCONFIRM: 'false',
  GOTRUE_MAILER_OTP_EXP: '600',
  GOTRUE_MAILER_OTP_LENGTH: '6',
  GOTRUE_MAILER_SECURE_EMAIL_CHANGE_ENABLED: 'true',
  GOTRUE_MAILER_SUBJECTS_CONFIRMATION: 'Seu código de entrada',
  GOTRUE_MAILER_SUBJECTS_MAGIC_LINK: 'Seu código de entrada',
  GOTRUE_MAILER_SUBJECTS_EMAIL_CHANGE: 'Confirme seu novo e-mail',
  GOTRUE_MAILER_TEMPLATES_CONFIRMATION: `${mailUrl}/templates/confirmation.html`,
  GOTRUE_MAILER_TEMPLATES_MAGIC_LINK: `${mailUrl}/templates/magic_link.html`,
  GOTRUE_MAILER_TEMPLATES_EMAIL_CHANGE: `${mailUrl}/templates/email_change.html`,
  GOTRUE_SMTP_HOST: '127.0.0.1',
  GOTRUE_SMTP_PORT: String(ports.smtp),
  GOTRUE_SMTP_USER: 'local',
  GOTRUE_SMTP_PASS: 'local',
  GOTRUE_SMTP_ADMIN_EMAIL: 'nao-responda@app.local',
  GOTRUE_SMTP_SENDER_NAME: 'App (local)',
  GOTRUE_SMTP_MAX_FREQUENCY: '60s',
  // Limites altos só na réplica local, para os testes não esbarrarem neles.
  // Os valores de produção estão em supabase/config.toml.
  GOTRUE_RATE_LIMIT_EMAIL_SENT: '1000',
  GOTRUE_RATE_LIMIT_OTP: '1000',
  GOTRUE_RATE_LIMIT_VERIFY: '1000',
  GOTRUE_RATE_LIMIT_TOKEN_REFRESH: '1000',
  GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED: 'true',
  GOTRUE_LOG_LEVEL: 'info',
};

const restEnv = {
  PGRST_DB_URI: `postgres://authenticator:${DB_PASSWORDS.authenticator}@127.0.0.1:${ports.db}/postgres`,
  PGRST_DB_SCHEMAS: 'public',
  PGRST_DB_EXTRA_SEARCH_PATH: 'public,extensions',
  PGRST_DB_ANON_ROLE: 'anon',
  PGRST_DB_USE_LEGACY_GUCS: 'false',
  PGRST_DB_MAX_ROWS: '1000',
  PGRST_JWT_SECRET: keys.jwtSecret,
  PGRST_SERVER_HOST: '127.0.0.1',
  PGRST_SERVER_PORT: String(ports.rest),
  PGRST_ADMIN_SERVER_PORT: String(ports.rest + 1),
  PGRST_LOG_LEVEL: 'error',
};

async function applyMigrations(client) {
  const { rows } = await client.query('select version from supabase_migrations.schema_migrations');
  const applied = new Set(rows.map((r) => r.version));
  const files = existsSync(paths.migrations)
    ? readdirSync(paths.migrations)
        .filter((f) => f.endsWith('.sql'))
        .sort()
    : [];
  for (const file of files) {
    const version = file.split('_')[0];
    if (applied.has(version)) continue;
    const text = readFileSync(join(paths.migrations, file), 'utf8');
    await client.query('begin');
    try {
      await client.query(text);
      await client.query('insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)', [
        version,
        file,
      ]);
      await client.query('commit');
      log(`migração aplicada: ${file}`);
    } catch (error) {
      await client.query('rollback');
      throw new Error(`migração ${file} falhou: ${error.message}`);
    }
  }
  await client.query(`notify pgrst, 'reload schema'`);
}

async function main() {
  mkdirSync(paths.logs, { recursive: true });
  ensureBinaries({ log });
  ensurePowerSync({ log });

  const fresh = await startPostgres();
  log(`Postgres em 127.0.0.1:${ports.db}`);

  await withDb((c) => c.query(readFileSync(paths.bootstrapSql, 'utf8')));

  execFileSync(join(paths.bin, 'auth', 'auth'), ['migrate'], {
    cwd: join(paths.bin, 'auth'),
    env: { ...process.env, ...authEnv },
    stdio: 'pipe',
  });

  await withDb(async (c) => {
    await applyMigrations(c);
    if (fresh && existsSync(paths.seed)) {
      await c.query(readFileSync(paths.seed, 'utf8'));
      log('dados de exemplo aplicados (supabase/seed.sql)');
    }
    const storage = await c.query('select 1 from pg_database where datname = $1', [STORAGE_DB]);
    if (storage.rows.length === 0) await c.query(`create database ${STORAGE_DB} owner powersync_storage_user`);
  });

  const pids = existsSync(paths.pidsFile) ? JSON.parse(readFileSync(paths.pidsFile, 'utf8')) : {};

  if (!(await isUp(`${mailUrl}/health`))) {
    pids.mailbox = spawnDetached('mailbox', process.execPath, [join(paths.root, 'scripts', 'stack', 'mailbox.mjs')]);
    await waitFor('mailbox', `${mailUrl}/health`);
  }
  if (!(await isUp(`http://127.0.0.1:${ports.auth}/health`))) {
    pids.auth = spawnDetached('auth', join(paths.bin, 'auth', 'auth'), ['serve'], {
      env: authEnv,
      cwd: join(paths.bin, 'auth'),
    });
    await waitFor('auth', `http://127.0.0.1:${ports.auth}/health`);
  }
  if (!(await isUp(`http://127.0.0.1:${ports.rest + 1}/ready`))) {
    pids.rest = spawnDetached('postgrest', join(paths.bin, 'postgrest'), [], { env: restEnv });
    await waitFor('postgrest', `http://127.0.0.1:${ports.rest + 1}/ready`);
  }
  if (!(await isUp(`${gatewayUrl}/health`))) {
    pids.gateway = spawnDetached('gateway', process.execPath, [join(paths.root, 'scripts', 'stack', 'gateway.mjs')]);
    await waitFor('gateway', `${gatewayUrl}/health`);
  }
  writePowerSyncConfig();
  if (!(await isUp(`${powersyncUrl}/probes/liveness`))) {
    const ps = powersyncCommand();
    pids.powersync = spawnDetached('powersync', ps.command, ps.args, { cwd: ps.cwd });
    await waitFor('powersync', `${powersyncUrl}/probes/liveness`, 90000);
  }
  writeFileSync(paths.pidsFile, JSON.stringify(pids, null, 2));

  const env = {
    url: gatewayUrl,
    anonKey: keys.anonKey,
    serviceKey: keys.serviceKey,
    jwtSecret: keys.jwtSecret,
    dbUrl,
    mailUrl,
    powersyncUrl,
  };
  writeFileSync(paths.envFile, JSON.stringify(env, null, 2));

  const appEnv = join(paths.root, '.env.local');
  if (!existsSync(appEnv)) {
    writeFileSync(
      appEnv,
      [
        `EXPO_PUBLIC_SUPABASE_URL=${gatewayUrl}`,
        `EXPO_PUBLIC_SUPABASE_ANON_KEY=${keys.anonKey}`,
        'EXPO_PUBLIC_INVITE_BASE_URL=http://localhost:8081',
        `EXPO_PUBLIC_POWERSYNC_URL=${powersyncUrl}`,
        '',
      ].join('\n'),
    );
    log('.env.local criado com os endereços locais');
  } else if (!readFileSync(appEnv, 'utf8').includes('EXPO_PUBLIC_POWERSYNC_URL=')) {
    writeFileSync(appEnv, `${readFileSync(appEnv, 'utf8').trimEnd()}\nEXPO_PUBLIC_POWERSYNC_URL=${powersyncUrl}\n`);
    log('.env.local: endereço do PowerSync local adicionado');
  }

  log(`API (gateway) em ${gatewayUrl}`);
  log(`caixa de e-mail em ${mailUrl}/messages`);
  log(`PowerSync em ${powersyncUrl}`);
  log('réplica pronta.');
}

main().catch((error) => {
  console.error(`✖ ${error.message}`);
  process.exit(1);
});
