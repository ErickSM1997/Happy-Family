import type { TaskRow } from '@/lib/powersync/schema';

import type { PersonPoints } from './balance';

/** Abaixo disso a semana diz pouco: o cartão não aparece. */
export const MIN_POINTS = 5;
/** Parte de cada um considerada equilibrada (inclusive). */
export const EVEN_LOW = 0.4;

export type BalanceMessage = { key: 'hidden' | 'even' | 'uneven'; heavier?: string; lighter?: string; suggestion?: TaskRow };

const total = (p: PersonPoints | undefined) => (p ? p.doing + p.remembering : 0);

/** O que o cartão diz: nada, "dividiram bem", ou quem segurou mais e uma tarefa para o outro puxar. */
export function balanceMessage(points: Record<string, PersonPoints>, me: string, partner: string, openTasks: readonly TaskRow[]): BalanceMessage {
  const mine = total(points[me]);
  const theirs = total(points[partner]);
  const sum = mine + theirs;
  if (sum < MIN_POINTS) return { key: 'hidden' };
  const share = mine / sum;
  if (share >= EVEN_LOW && share <= 1 - EVEN_LOW) return { key: 'even' };
  const [heavier, lighter] = mine > theirs ? [me, partner] : [partner, me];
  const suggestion = openTasks
    .filter((t) => !t.done_at && !t.deleted_at && !t.logged && (t.assignee_id === null || t.assignee_id === heavier))
    .sort((a, b) => (b.effort ?? 2) - (a.effort ?? 2) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))[0];
  return { key: 'uneven', heavier, lighter, ...(suggestion ? { suggestion } : {}) };
}
