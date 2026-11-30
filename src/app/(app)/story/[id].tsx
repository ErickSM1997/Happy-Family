import { usePowerSync } from '@powersync/react';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Pencil, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, IconButton, ScreenHeader, Skeleton, Text, useTheme, useToast } from '@/design';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { PhotoOfflineError, uploadStoryPhoto, useSignedUrls } from '@/features/stories/photos';
import { addStoryPhoto, MAX_STORY_PHOTOS, removeStoryPhoto, softDeleteStory } from '@/features/stories/stories-repo';
import { useStory } from '@/features/stories/useStories';
import { formatLongDate } from '@/lib/format';

/** Uma história: texto, lugar, dia e até 10 fotos. */
export default function StoryDetail() {
  const { t, i18n } = useTranslation();
  const { radius, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: me } = useMe();
  const { story, photos, isLoading } = useStory(id);
  const urls = useSignedUrls(photos.map((p) => p.storage_path ?? ''));
  const [uploading, setUploading] = useState(false);

  const header = (
    <ScreenHeader
      onBack={() => router.back()}
      backLabel={t('common:actions.back')}
      trailing={
        story ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon={Pencil} accessibilityLabel={t('stories:detail.edit')} onPress={() => router.push({ pathname: '/story/edit', params: { id: story.id } })} />
            <IconButton
              icon={Trash2}
              accessibilityLabel={t('stories:detail.delete')}
              onPress={async () => {
                await softDeleteStory(db, story.id);
                toast.show({ message: t('stories:detail.deleted'), actionLabel: t('common:actions.undo'), onAction: () => softDeleteStory(db, story.id, false) });
                router.back();
              }}
            />
          </View>
        ) : null
      }
    />
  );

  if (isLoading) {
    return (
      <AppScreen header={header}>
        <Skeleton height={240} />
      </AppScreen>
    );
  }
  if (!story || story.deleted_at || !me?.couple) {
    return (
      <AppScreen header={header}>
        <EmptyState title={t('stories:detail.notFound')} />
      </AppScreen>
    );
  }
  const couple = me.couple;

  const addPhoto = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setUploading(true);
    try {
      const uploaded = await uploadStoryPhoto({ coupleId: couple.id, storyId: story.id, uri: asset.uri, width: asset.width, height: asset.height });
      await addStoryPhoto(db, { storyId: story.id, coupleId: couple.id, userId: me.userId, ...uploaded });
    } catch (e) {
      toast.show({ message: t(e instanceof PhotoOfflineError ? 'stories:detail.offline' : 'stories:detail.failed') });
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppScreen header={header} testID="story-detail">
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="title1">{story.title}</Text>
          <Text tone="muted">{[formatLongDate(story.happened_on ?? '', i18n.language), story.place].filter(Boolean).join(' · ')}</Text>
        </View>
        {story.body ? <Text>{story.body}</Text> : null}
        {photos.map((photo, index) => (
          <View key={photo.id}>
            {urls[index] ? (
              <Image
                source={{ uri: urls[index] }}
                style={{ width: '100%', aspectRatio: photo.width && photo.height ? photo.width / photo.height : 4 / 3, borderRadius: radius.row }}
                contentFit="cover"
                accessibilityLabel={t('stories:detail.photo', { n: index + 1, count: photos.length })}
              />
            ) : (
              <Skeleton height={220} />
            )}
            <View style={{ position: 'absolute', top: space.sm, end: space.sm }}>
              <IconButton icon={X} accessibilityLabel={t('stories:detail.removePhoto')} onPress={() => removeStoryPhoto(db, photo.id)} />
            </View>
          </View>
        ))}
        {photos.length < MAX_STORY_PHOTOS ? (
          <Button
            variant="secondary"
            icon={ImagePlus}
            label={uploading ? t('stories:detail.uploading') : t('stories:detail.addPhoto')}
            loading={uploading}
            onPress={addPhoto}
            testID="story-add-photo"
          />
        ) : (
          <Text variant="footnote" tone="muted">
            {t('stories:detail.maxPhotos', { count: MAX_STORY_PHOTOS })}
          </Text>
        )}
      </View>
    </AppScreen>
  );
}
