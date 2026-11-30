import type { StoryRow } from '@/lib/powersync/schema';

import { storyTimeline } from './timeline';

const story = (id: string, happened_on: string): StoryRow =>
  ({ id, couple_id: 'c1', title: id, happened_on, body: null, place: null, deleted_at: null }) as StoryRow;

test('histórias e marcos do mais recente ao mais antigo, só até hoje', () => {
  const items = storyTimeline([story('praia', '2025-01-20'), story('mudança', '2026-03-01')], '2024-01-01', '2026-11-30');
  expect(items.map((i) => (i.kind === 'story' ? `story:${i.story.id}` : `${i.milestone.kind}:${i.milestone.value}@${i.date}`))).toEqual([
    'days:1000@2026-09-26',
    'story:mudança',
    'years:2@2026-01-01',
    'days:500@2025-05-14',
    'story:praia',
    'years:1@2025-01-01',
    'days:100@2024-04-09',
    'start:0@2024-01-01',
  ]);
});

test('dia 1000 e seguintes entram; história no mesmo dia de um marco vem antes dele', () => {
  const items = storyTimeline([story('festa', '2026-09-25')], '2023-12-31', '2026-11-30');
  const head = items.slice(0, 3).map((i) => (i.kind === 'story' ? i.story.id : `${i.milestone.kind}:${i.milestone.value}`));
  expect(head).toEqual(['festa', 'days:1000', 'years:2']);
});

test('histórias apagadas ficam de fora; início no futuro não mostra marcos', () => {
  const gone = { ...story('x', '2026-01-01'), deleted_at: '2026-02-01T00:00:00Z' } as StoryRow;
  expect(storyTimeline([gone], '2027-01-01', '2026-11-30')).toEqual([]);
});
