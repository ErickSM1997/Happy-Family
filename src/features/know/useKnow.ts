import { useQuery } from '@powersync/react';

import { useMe } from '@/features/shell/useMe';
import type { KnowCardRow } from '@/lib/powersync/schema';

/** O meu cartão e o do par (cada um é a linha com id = a pessoa). */
export function useKnowCards() {
  const { data } = useMe();
  const { data: rows, isLoading } = useQuery<KnowCardRow>('select * from know_cards');
  return {
    mine: rows.find((r) => r.id === data?.userId) ?? null,
    partner: rows.find((r) => r.id === data?.partner?.id) ?? null,
    isLoading,
  };
}
