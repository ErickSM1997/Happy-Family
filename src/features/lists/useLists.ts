import { useQuery } from '@powersync/react';

import type { ListItemRow, ListRow } from '@/lib/powersync/schema';

export type ListWithCounts = ListRow & { total: number; checked: number };

export function useLists() {
  return useQuery<ListWithCounts>(
    `select l.*,
       (select count(*) from list_items i where i.list_id = l.id and i.deleted_at is null) as total,
       (select count(*) from list_items i where i.list_id = l.id and i.deleted_at is null and i.checked_at is not null) as checked
     from lists l where l.deleted_at is null order by l.created_at`,
  );
}

export function useList(id: string | undefined) {
  return useQuery<ListRow>('select * from lists where id = ?', [id ?? '']);
}

export function useListItems(listId: string | undefined) {
  return useQuery<ListItemRow>('select * from list_items where list_id = ? and deleted_at is null', [listId ?? '']);
}

export function useListItem(id: string | undefined) {
  return useQuery<ListItemRow>('select * from list_items where id = ?', [id ?? '']);
}
