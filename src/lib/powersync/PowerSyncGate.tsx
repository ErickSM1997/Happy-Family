import type { AbstractPowerSyncDatabase, PowerSyncBackendConnector } from '@powersync/common';
import { PowerSyncContext } from '@powersync/react';
import { type ReactNode, useEffect, useMemo } from 'react';

import { forgetBootstrapCache } from '@/features/couple/bootstrap';
import { config } from '@/lib/config';
import { kv } from '@/lib/kv';
import { supabase } from '@/lib/supabase';

import { createConnector } from './connector';
import { openDatabase } from './database';

/** De quem é o banco local agora (para apagar ao sair ou ao trocar de conta no mesmo aparelho). */
const OWNER_KEY = 'powersync:owner';

/** Envio rápido da fila: a alteração chega ao par em segundos. */
const CONNECT_OPTIONS = { crudUploadThrottleMs: 250 } as const;

let shared: AbstractPowerSyncDatabase | null = null;

/** Um banco local por aparelho, aberto na primeira vez que alguém precisa dele. */
export function getDatabase(): AbstractPowerSyncDatabase {
  shared ??= openDatabase();
  return shared;
}

type Props = {
  /** Pessoa com sessão (null = ninguém; só renderize depois de a sessão carregar). */
  userId: string | null;
  /** Já tem consentimento, nome e espaço: pode sincronizar. */
  active: boolean;
  children: ReactNode;
  /** Para testes. */
  database?: AbstractPowerSyncDatabase;
  connector?: PowerSyncBackendConnector;
};

/**
 * Liga o banco local à conta: conecta quando a pessoa tem espaço; ao sair (ou ao entrar outra
 * pessoa no mesmo aparelho) apaga tudo o que era da anterior.
 */
export function PowerSyncGate({ userId, active, children, database, connector }: Props) {
  const db = useMemo(() => database ?? getDatabase(), [database]);
  const conn = useMemo(() => connector ?? createConnector(supabase, config.powersyncUrl), [connector]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const owner = await kv.get(OWNER_KEY);
      if (owner && owner !== userId) {
        await db.disconnectAndClear();
        await forgetBootstrapCache(owner);
        await kv.remove(OWNER_KEY);
      }
      if (cancelled || !userId) return;
      if (active) {
        await kv.set(OWNER_KEY, userId);
        await db.connect(conn, CONNECT_OPTIONS);
      } else {
        await db.disconnect();
      }
    })().catch((error: unknown) => console.warn('sincronização', error));
    return () => {
      cancelled = true;
    };
  }, [db, conn, userId, active]);

  return <PowerSyncContext.Provider value={db}>{children}</PowerSyncContext.Provider>;
}
