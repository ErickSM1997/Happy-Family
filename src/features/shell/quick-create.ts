import type { Href } from 'expo-router';

import type { CivilDate } from '@/lib/dates/civil';

import type { TabId } from './modules';
import type { TodoSegment } from './todo-segment';

/** Para onde vai o "+" de cada aba: o que mais se cria ali, em um toque. */
export function quickCreateTarget(tab: TabId, segment: TodoSegment, calendarDay: CivilDate | null): Href {
  if (tab === 'calendar') return { pathname: '/event/edit', params: calendarDay ? { date: calendarDay } : {} };
  if (tab === 'todo') return segment === 'lists' ? '/list/edit' : '/task/edit';
  if (tab === 'us') return { pathname: '/create', params: { scope: 'us' } };
  return '/create';
}
