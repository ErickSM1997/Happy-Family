import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/features/auth/session';
import { bootstrapKey, useBootstrap } from '@/features/couple/bootstrap';

/** A pessoa logada e o bootstrap dela, com um atalho para recarregar depois de uma mudança. */
export function useMe() {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const bootstrap = useBootstrap(userId);
  const queryClient = useQueryClient();
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: bootstrapKey(userId) }),
    [queryClient, userId],
  );
  return { session, userId, bootstrap, data: bootstrap.data, refresh };
}
