import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, TextField, useTheme } from '@/design';
import { DateField } from '@/features/agenda/components/DateField';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { saveStory } from '@/features/stories/stories-repo';
import { useStory } from '@/features/stories/useStories';
import type { StoryRow } from '@/lib/powersync/schema';

/** Folha de criar ou editar uma história. */
export default function EditStory() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { story, isLoading } = useStory(id);
  if (id && isLoading) return null;
  return <StoryForm key={story?.id ?? 'new'} story={story} />;
}

function StoryForm({ story }: { story: StoryRow | null }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { data: me } = useMe();
  const today = useToday(me?.couple?.timezone ?? 'America/Sao_Paulo');
  const [title, setTitle] = useState(story?.title ?? '');
  const [date, setDate] = useState(story?.happened_on ?? today);
  const [place, setPlace] = useState(story?.place ?? '');
  const [body, setBody] = useState(story?.body ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim()) {
      setError(t('stories:edit.required'));
      return;
    }
    if (!me?.couple) return;
    const id = await saveStory(db, { id: story?.id, coupleId: me.couple.id, userId: me.userId, title, happenedOn: date, body, place });
    if (story) router.back();
    else router.replace({ pathname: '/story/[id]', params: { id } });
  };

  return (
    <AppScreen
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={story ? t('stories:edit.titleEdit') : t('stories:edit.titleNew')} />}
      testID="story-edit-sheet"
    >
      <View style={{ gap: space.lg }}>
        <TextField
          label={t('stories:edit.name')}
          placeholder={t('stories:edit.namePlaceholder')}
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            setError(null);
          }}
          maxLength={120}
          error={error ?? undefined}
          testID="story-title"
        />
        <DateField label={t('stories:edit.date')} value={date} onChange={setDate} today={today} testID="story-date" />
        <TextField label={t('stories:edit.place')} placeholder={t('stories:edit.placePlaceholder')} value={place} onChangeText={setPlace} maxLength={120} />
        <TextField label={t('stories:edit.body')} placeholder={t('stories:edit.bodyPlaceholder')} value={body} onChangeText={setBody} maxLength={5000} multiline />
        <Button label={t('stories:edit.save')} onPress={save} testID="story-save" />
      </View>
    </AppScreen>
  );
}
