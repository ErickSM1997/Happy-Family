import { useQuery } from '@powersync/react';

import { useMe } from '@/features/shell/useMe';
import type { NoteRow } from '@/lib/powersync/schema';

/** Recados do casal, do mais novo ao mais antigo. */
export function useNotes() {
  return useQuery<NoteRow>('select * from notes where deleted_at is null order by created_at desc');
}

/** O último recado que o par deixou (para o Início). */
export function useLastPartnerNote(): NoteRow | null {
  const { data } = useMe();
  const { data: rows } = useQuery<NoteRow>(
    'select * from notes where deleted_at is null and created_by is not ? order by created_at desc limit 1',
    [data?.userId ?? ''],
  );
  return data?.partner ? (rows[0] ?? null) : null;
}
