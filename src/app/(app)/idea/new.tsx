import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ChipGroup, ScreenHeader, Text, TextField, useTheme } from '@/design';
import { type Place, PLACES } from '@/features/ideas/catalog';
import { createCoupleIdea } from '@/features/ideas/ideas-repo';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

/** Folha de criar uma ideia de vocês: o que fazer, uma nota e o tipo de programa. */
export default function NewIdea() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [place, setPlace] = useState<Place>('home');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim()) {
      setError(t('ideas:new.required'));
      return;
    }
    if (!me?.couple) return;
    await createCoupleIdea(db, { coupleId: me.couple.id, title, note, place });
    router.back();
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('ideas:new.title')} />} testID="idea-new-sheet">
      <View style={{ gap: space.lg }}>
        <TextField
          label={t('ideas:new.name')}
          placeholder={t('ideas:new.namePlaceholder')}
          value={title}
          onChangeText={setTitle}
          maxLength={120}
          error={error ?? undefined}
          testID="idea-title"
        />
        <TextField
          label={t('ideas:new.note')}
          placeholder={t('ideas:new.notePlaceholder')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          multiline
        />
        <Text variant="footnote" tone="muted">
          {t('ideas:new.place')}
        </Text>
        <ChipGroup<Place>
          options={PLACES.map((p) => ({ value: p, label: t(`ideas:place.${p}`) }))}
          value={place}
          onChange={(value) => setPlace(value ?? 'home')}
          accessibilityLabel={t('ideas:new.place')}
        />
        <Button label={t('ideas:new.save')} onPress={save} testID="idea-save" />
      </View>
    </AppScreen>
  );
}
