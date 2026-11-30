import { useQuery } from '@powersync/react';

import { useMe } from '@/features/shell/useMe';
import type { CoupleIdeaRow, IdeaCardRow, PlanRow } from '@/lib/powersync/schema';

export function useIdeaCards() {
  return useQuery<IdeaCardRow>('select * from idea_cards order by cast(id as integer)');
}

export function useIdeaCard(id: string | undefined) {
  return useQuery<IdeaCardRow>('select * from idea_cards where id = ?', [id ?? '']);
}

/** Minhas curtidas (só eu tenho no aparelho). */
export function useMySwipes() {
  const { data } = useMe();
  return useQuery<{ idea_id: number; liked: number }>('select idea_id, liked from idea_swipes where user_id = ?', [data?.userId ?? '']);
}

export function useCoupleIdeas() {
  return useQuery<CoupleIdeaRow>('select * from couple_ideas where deleted_at is null order by created_at desc');
}

export type PlanWithEvent = PlanRow & { start_date: string | null; start_time: string | null; event_tz: string | null };

const PLAN_SELECT = `select p.*, e.start_date, e.start_time, e.timezone as event_tz
                       from plans p
                       left join events e on e.id = p.event_id and e.deleted_at is null`;

export function usePlans() {
  return useQuery<PlanWithEvent>(`${PLAN_SELECT} where p.deleted_at is null order by coalesce(p.matched_at, p.created_at) desc`);
}

export function usePlan(id: string | undefined) {
  return useQuery<PlanWithEvent>(`${PLAN_SELECT} where p.id = ?`, [id ?? '']);
}
