import { useQuery } from '@powersync/react';

import type { StoryPhotoRow, StoryRow } from '@/lib/powersync/schema';

export type StoryWithCover = StoryRow & { cover_path: string | null; photo_count: number };

/** Histórias do casal com a primeira foto e o total de fotos. */
export function useStories() {
  return useQuery<StoryWithCover>(
    `select s.*,
            (select p.storage_path from story_photos p where p.story_id = s.id and p.deleted_at is null order by p.position limit 1) as cover_path,
            (select count(*) from story_photos p where p.story_id = s.id and p.deleted_at is null) as photo_count
       from stories s
      where s.deleted_at is null
      order by s.happened_on desc, s.created_at desc`,
  );
}

export function useStory(id: string | undefined) {
  const story = useQuery<StoryRow>('select * from stories where id = ?', [id ?? '']);
  const photos = useQuery<StoryPhotoRow>('select * from story_photos where story_id = ? and deleted_at is null order by position', [id ?? '']);
  return { story: story.data[0] ?? null, photos: photos.data, isLoading: story.isLoading || photos.isLoading };
}
