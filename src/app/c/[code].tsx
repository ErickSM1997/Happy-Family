import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/session';
import { usePendingInvite } from '@/features/onboarding/pending-invite';

/**
 * Link de convite (<domínio>/c/<código>), aberto pelo app instalado.
 * Guarda o código e segue: sem conta, a entrada começa; com conta, vai direto para o aceite.
 */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session } = useSession();
  const { remember } = usePendingInvite();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    remember(typeof code === 'string' ? code : null).finally(() => setSaved(true));
  }, [code, remember]);

  if (!saved) return null;
  return <Redirect href={session ? '/' : '/welcome'} />;
}
