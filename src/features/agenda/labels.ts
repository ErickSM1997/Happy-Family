// Textos da agenda montados a partir dos dados (tudo pelos arquivos de tradução).
import type { TFunction } from 'i18next';

import { categoryColors, type CategoryColorKey, type ColorScheme, type Palette } from '@/design';
import { parseCivil } from '@/lib/dates/civil';
import { minutesToTime, zonedParts } from '@/lib/dates/zone';
import { formatShortDate, weekdayLabels } from '@/lib/format';
import type { CategoryRow } from '@/lib/powersync/schema';

import { isDerived } from './derived-dates';
import { REMINDER, REMINDER_KEYS } from './events-repo';
import type { Occurrence } from './occurrences';
import type { RecurrenceRule } from './recurrence';
import type { People } from './useAgenda';

type Pronoun = 'she' | 'he' | 'they' | 'none' | null | undefined;

export function partnerOwnerLabel(t: TFunction, name: string | null | undefined, pronoun: Pronoun): string {
  if (!name) return t('agenda:owner.partnerFallback');
  const context = pronoun === 'she' || pronoun === 'he' ? pronoun : undefined;
  return t('agenda:owner.partner', { name, context });
}

export function ownerLabel(t: TFunction, ownerId: string | null, people: People): string {
  if (!ownerId) return t('agenda:owner.ours');
  if (ownerId === people.me.id) return t('agenda:owner.mine');
  if (people.partner && ownerId === people.partner.id) return partnerOwnerLabel(t, people.partner.name, people.partner.pronoun);
  return t('agenda:owner.ours');
}

export function occurrenceTitle(t: TFunction, occ: Occurrence, people: People): string {
  const event = occ.event;
  if (!isDerived(occ.eventId)) return event.title ?? '';
  if (event.kind === 'birthday') {
    if (event.owner_id === people.me.id) return t('agenda:derived.myBirthday');
    return t('agenda:derived.birthdayOf', { name: event.title || t('common:partnerFallback') });
  }
  const years = parseCivil(occ.occurrenceDate).year - parseCivil(event.start_date ?? occ.occurrenceDate).year;
  return years > 0 ? t('agenda:derived.together', { count: years }) : t('agenda:derived.beginning');
}

export function occurrenceTime(t: TFunction, occ: Occurrence, people: People, viewerTz: string, locale: string): string {
  if (occ.allDay) {
    return occ.endDate !== occ.startDate
      ? `${t('agenda:allDay')} · ${t('agenda:untilDate', { date: formatShortDate(occ.endDate, locale) })}`
      : t('agenda:allDay');
  }
  const start = minutesToTime(occ.startMinutes ?? 0);
  const end = minutesToTime(occ.endMinutes ?? 0);
  let text =
    occ.endDate === occ.startDate
      ? t('agenda:timeRange', { start, end })
      : `${start} · ${t('agenda:untilDate', { date: formatShortDate(occ.endDate, locale) })}`;
  const partner = people.partner;
  if (people.distanceMode && partner && partner.timezone !== viewerTz && occ.startInstant !== null) {
    const there = zonedParts(occ.startInstant, partner.timezone);
    text += ` · ${t('agenda:partnerTime', { time: minutesToTime(there.minutes), name: partner.name ?? t('common:partnerFallback') })}`;
  }
  return text;
}

export function repeatSummary(t: TFunction, rule: RecurrenceRule, locale: string, firstWeekday: number): string {
  if (rule.repeat === 'none') return t('agenda:repeat.none');
  let text = t(`agenda:repeat.summary.${rule.repeat}`, { count: rule.interval });
  if (rule.repeat === 'weekly' && rule.weekdays > 0) {
    const names = weekdayLabels(locale, 0, 'short');
    const days = Array.from({ length: 7 }, (_, i) => (firstWeekday + i) % 7).filter((d) => (rule.weekdays & (1 << d)) !== 0);
    text += ` · ${days.map((d) => names[d]).join(', ')}`;
  }
  if (rule.until) text += ` · ${t('agenda:untilDate', { date: formatShortDate(rule.until, locale) })}`;
  return text;
}

export function remindersSummary(t: TFunction, mask: number): string {
  const labels = REMINDER_KEYS.filter((k) => (mask & REMINDER[k]) !== 0).map((k) => t(`agenda:reminders.${k}`));
  return labels.length ? labels.join(', ') : t('agenda:reminders.none');
}

/** Cor da ocorrência: a da categoria; sem categoria, a de quem é ("both" = degradê dos dois). */
export function occurrenceColor(
  occ: Occurrence,
  categories: Map<string, CategoryRow>,
  people: People,
  scheme: ColorScheme,
  colors: Palette,
): string | 'both' {
  const category = occ.event.category_id ? categories.get(occ.event.category_id) : undefined;
  if (category?.color && category.color in categoryColors[scheme]) {
    return categoryColors[scheme][category.color as CategoryColorKey].fill;
  }
  const owner = occ.event.owner_id;
  if (owner && owner === people.me.id) return people.me.slot === 1 ? colors.person1 : colors.person2;
  if (owner && people.partner && owner === people.partner.id) return people.partner.slot === 1 ? colors.person1 : colors.person2;
  return 'both';
}
