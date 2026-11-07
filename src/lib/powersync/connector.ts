import type { PowerSyncBackendConnector } from '@powersync/common';
import type { SupabaseClient } from '@supabase/supabase-js';

import { createUploader } from './upload';

/** Liga o PowerSync ao Supabase: o token da sessão abre a sincronização e a fila sobe pelo PostgREST. */
export function createConnector(supabase: SupabaseClient, endpoint: string): PowerSyncBackendConnector {
  return {
    async fetchCredentials() {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) return null;
      return {
        endpoint,
        token: session.access_token,
        expiresAt: session.expires_at ? new Date(session.expires_at * 1000) : undefined,
      };
    },
    // Só o código e a tabela vão para o log, nunca o conteúdo.
    uploadData: createUploader(supabase, (message) => console.warn(message)),
  };
}
