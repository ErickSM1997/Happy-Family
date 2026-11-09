import type { TFunction } from 'i18next';

import type { People } from '@/features/agenda/useAgenda';
import { addDays, type CivilDate, compareCivil } from '@/lib/dates/civil';
import { formatShortDate } from '@/lib/format';

export function assigneeLabel(t: TFunction, assigneeId: string | null, people: People): string {
  if (!assigneeId) return t('tasks:assignee.both');
  if (assigneeId === people.me.id) return t('tasks:assignee.me');
  return people.partner?.id === assigneeId ? (people.partner.name ?? t('common:partnerFallback')) : t('tasks:assignee.both');
}

export function dueLabel(t: TFunction, due: CivilDate | null, today: CivilDate, locale: string): { text: string; overdue: boolean } | null {
  if (!due) return null;
  const order = compareCivil(due, today);
  if (order < 0) return { text: t('tasks:due.overdue', { date: formatShortDate(due, locale) }), overdue: true };
  if (order === 0) return { text: t('tasks:due.today'), overdue: false };
  if (due === addDays(today, 1)) return { text: t('tasks:due.tomorrow'), overdue: false };
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${due}T12:00:00Z`),
  );
  return { text: `${weekday}, ${formatShortDate(due, locale)}`, overdue: false };
}

/** Texto da cutucada no tom do nível (o mesmo que chega no celular do par). */
export function nudgeMessage(t: TFunction, level: 1 | 2 | 3, title: string): string {
  return t(`tasks:nudge.level${level}`, { title });
}
