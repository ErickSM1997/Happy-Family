import { useQuery } from '@powersync/react';
import { useMemo } from 'react';

import { usePeople } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { useMe } from '@/features/shell/useMe';
import { addDays, type CivilDate } from '@/lib/dates/civil';
import { firstWeekday } from '@/lib/dates/week';
import type { EventRow, ListItemRow, ListRow, TaskRow } from '@/lib/powersync/schema';

import { type BalanceEntry, balanceEntries, computeBalance, type PersonPoints, weekRange } from './balance';

export const WEEKS_SHOWN = 4;

export type WeekBalance = { start: CivilDate; end: CivilDate; points: Record<string, PersonPoints>; entries: BalanceEntry[] };

/** Equilíbrio das últimas 4 semanas (a primeira é esta), calculado com o que já está no aparelho. */
export function useBalance() {
  const { data: me } = useMe();
  const people = usePeople();
  const timeZone = me?.couple?.timezone ?? 'America/Sao_Paulo';
  const today = useToday(timeZone);
  const { start } = weekRange(today, firstWeekday());
  const since = addDays(start, -7 * (WEEKS_SHOWN - 1) - 1);
  const tasks = useQuery<TaskRow>('select * from tasks where deleted_at is null and done_at >= ?', [since]);
  const events = useQuery<EventRow>('select * from events where deleted_at is null and start_date >= ?', [since]);
  const items = useQuery<ListItemRow>('select * from list_items where deleted_at is null and checked_at >= ?', [since]);
  const lists = useQuery<ListRow>('select * from lists');
  const open = useQuery<TaskRow>('select * from tasks where deleted_at is null and done_at is null and coalesce(logged, 0) = 0');

  const weeks = useMemo<WeekBalance[]>(() => {
    if (!people?.partner) return [];
    const pair = [people.me.id, people.partner.id] as const;
    return Array.from({ length: WEEKS_SHOWN }, (_, i) => {
      const weekStart = addDays(start, -7 * i);
      const input = { tasks: tasks.data, events: events.data, items: items.data, people: pair, weekStart, today, timeZone };
      return { start: weekStart, end: addDays(weekStart, 6), points: computeBalance(input), entries: balanceEntries(input) };
    });
  }, [people, start, today, timeZone, tasks.data, events.data, items.data]);

  return { people, weeks, tasks: tasks.data, events: events.data, lists: lists.data, openTasks: open.data };
}
