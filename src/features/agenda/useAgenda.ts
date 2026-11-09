import { useQuery } from '@powersync/react';
import { useMemo } from 'react';

import { deviceTimeZone } from '@/features/couple/days';
import { useMe } from '@/features/shell/useMe';
import type { CivilDate } from '@/lib/dates/civil';
import type { CategoryRow, EventRow } from '@/lib/powersync/schema';

import { derivedEvents } from './derived-dates';
import { expandOccurrences } from './occurrences';

export function useEvents() {
  return useQuery<EventRow>('select * from events where deleted_at is null');
}

export function useEvent(id: string | undefined) {
  return useQuery<EventRow>('select * from events where id = ?', [id ?? '']);
}

export function useCategories() {
  return useQuery<CategoryRow>('select * from categories where deleted_at is null order by name collate nocase');
}

/** Fuso de quem está vendo (o do aparelho; o perfil acompanha o aparelho). */
export function useViewerTz(): string {
  return useMemo(() => deviceTimeZone(), []);
}

/** Ocorrências entre `from` e `to` (eventos do casal + aniversários e data do casal). */
export function useOccurrences(from: CivilDate, to: CivilDate) {
  const events = useEvents();
  const { data: boot } = useMe();
  const tz = useViewerTz();
  const occurrences = useMemo(() => {
    const all = [...events.data, ...(boot ? derivedEvents(boot) : [])];
    return expandOccurrences(all, from, to, tz);
  }, [events.data, boot, from, to, tz]);
  return { occurrences, isLoading: events.isLoading, error: events.error, refresh: events.refresh };
}

/** Cor e nome de cada pessoa para "de quem é". */
export function usePeople() {
  const { data } = useMe();
  return useMemo(() => {
    if (!data?.couple) return null;
    return {
      me: { id: data.userId, name: data.profile.name, slot: data.couple.mySlot, timezone: data.profile.timezone },
      partner: data.partner
        ? { id: data.partner.id, name: data.partner.name, slot: data.partner.slot, timezone: data.partner.timezone, pronoun: data.partner.pronoun }
        : null,
      distanceMode: data.couple.distanceMode,
    };
  }, [data]);
}

export type People = NonNullable<ReturnType<typeof usePeople>>;
