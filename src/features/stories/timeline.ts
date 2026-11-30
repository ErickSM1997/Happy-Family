import { addDays, addYearsClamped, type CivilDate, compareCivil, parseCivil } from '@/lib/dates/civil';
import type { StoryRow } from '@/lib/powersync/schema';

export type TimelineMilestone = { kind: 'start'; value: 0 } | { kind: 'days' | 'years'; value: number };
export type TimelineItem =
  | { kind: 'story'; date: CivilDate; story: StoryRow }
  | { kind: 'milestone'; date: CivilDate; milestone: TimelineMilestone };

const ROUND_DAYS = (limit: number): number[] => {
  const days = [100, 500];
  for (let d = 1000; d <= limit; d += 1000) days.push(d);
  return days.filter((d) => d <= limit);
};

/** Linha do tempo do casal: histórias e marcos (começo, dias 100/500/1000…, cada ano), do mais recente ao mais antigo. */
export function storyTimeline(stories: readonly StoryRow[], startedOn: CivilDate | null, today: CivilDate): TimelineItem[] {
  const items: TimelineItem[] = stories
    .filter((s) => !s.deleted_at && s.happened_on)
    .map((story) => ({ kind: 'story' as const, date: story.happened_on as CivilDate, story }));

  if (startedOn && compareCivil(startedOn, today) <= 0) {
    items.push({ kind: 'milestone', date: startedOn, milestone: { kind: 'start', value: 0 } });
    const span = parseCivil(today).year - parseCivil(startedOn).year;
    for (let years = 1; years <= span; years++) {
      const date = addYearsClamped(startedOn, years);
      if (compareCivil(date, today) <= 0) items.push({ kind: 'milestone', date, milestone: { kind: 'years', value: years } });
    }
    for (const day of ROUND_DAYS(100_000)) {
      const date = addDays(startedOn, day - 1);
      if (compareCivil(date, today) > 0) break;
      items.push({ kind: 'milestone', date, milestone: { kind: 'days', value: day } });
    }
  }

  // Mais recente primeiro; no mesmo dia, a história antes do marco.
  return items.sort((a, b) => compareCivil(b.date, a.date) || (a.kind === b.kind ? 0 : a.kind === 'story' ? -1 : 1));
}
