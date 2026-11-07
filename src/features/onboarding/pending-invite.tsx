import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { normalizeInviteCode } from '@/features/couple/invite-code';
import { kv } from '@/lib/kv';

const KEY = 'pending-invite';

export type PendingInvite = { code: string | null } | null;

type PendingInviteApi = {
  pendingInvite: PendingInvite;
  loaded: boolean;
  /** Guarda a intenção de entrar por convite (com o código, quando veio de um link). */
  remember: (code: string | null) => Promise<void>;
  clear: () => Promise<void>;
};

const PendingInviteContext = createContext<PendingInviteApi>({
  pendingInvite: null,
  loaded: false,
  remember: async () => undefined,
  clear: async () => undefined,
});

/** Lembra o convite durante a entrada (e-mail, código, termos, perfil), mesmo se o app fechar. */
export function PendingInviteProvider({ children }: { children: ReactNode }) {
  const [pendingInvite, setPendingInvite] = useState<PendingInvite>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    kv.get(KEY).then((raw) => {
      try {
        setPendingInvite(raw ? (JSON.parse(raw) as PendingInvite) : null);
      } catch {
        setPendingInvite(null);
      }
      setLoaded(true);
    });
  }, []);

  const remember = useCallback(async (code: string | null) => {
    const value = { code: code ? normalizeInviteCode(code) : null };
    setPendingInvite(value);
    await kv.set(KEY, JSON.stringify(value));
  }, []);

  const clear = useCallback(async () => {
    setPendingInvite(null);
    await kv.remove(KEY);
  }, []);

  const api = useMemo(() => ({ pendingInvite, loaded, remember, clear }), [pendingInvite, loaded, remember, clear]);
  return <PendingInviteContext.Provider value={api}>{children}</PendingInviteContext.Provider>;
}

export function usePendingInvite(): PendingInviteApi {
  return useContext(PendingInviteContext);
}
