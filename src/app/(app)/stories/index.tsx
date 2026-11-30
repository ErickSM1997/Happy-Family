import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Flag, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, EmptyState, GlassCard, IllustrationCelebrate, ScreenHeader, Skeleton, Text, useTheme } from '@/design';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { useSignedUrls } from '@/features/stories/photos';
import { storyTimeline, type TimelineMilestone } from '@/features/stories/timeline';
import { type StoryWithCover, useStories } from '@/features/stories/useStories';
import { formatLongDate } from '@/lib/format';

function StoryItem({ story, cover }: { story: StoryWithCover; cover: string | null }) {
  const { t, i18n } = useTranslation();
  const { radius, space } = useTheme();
  const date = formatLongDate(story.happened_on ?? '', i18n.language);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/story/[id]', params: { id: story.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${story.title}. ${date}`}
      testID={`story-${story.id}`}
    >
      <GlassCard>
        <View style={{ gap: space.md }}>
          {cover ? <Image source={{ uri: cover }} style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: radius.row }} contentFit="cover" accessible={false} /> : null}
          <View style={{ gap: space.xxs }}>
            <Text variant="headline">{story.title}</Text>
            <Text variant="footnote" tone="muted">
              {[date, story.place, story.photo_count > 0 ? t('stories:photos', { count: story.photo_count }) : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
      </GlassCard>
    </Pressable>
  );
}

function MilestoneItem({ milestone, date }: { milestone: TimelineMilestone; date: string }) {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const label =
    milestone.kind === 'start'
      ? t('stories:milestone.start')
      : milestone.kind === 'days'
        ? t('stories:milestone.days', { count: milestone.value })
        : t('stories:milestone.years', { count: milestone.value });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm }} accessible accessibilityLabel={`${label}. ${formatLongDate(date, i18n.language)}`}>
      <Flag size={18} color={colors.accentInk} aria-hidden />
      <View style={{ flex: 1 }}>
        <Text variant="subhead">{label}</Text>
        <Text variant="footnote" tone="muted">
          {formatLongDate(date, i18n.language)}
        </Text>
      </View>
    </View>
  );
}

/** Nossas histórias: a linha do tempo do casal, com fotos e marcos. */
export default function Stories() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data: me } = useMe();
  const today = useToday(me?.couple?.timezone ?? 'America/Sao_Paulo');
  const { data, isLoading } = useStories();
  const covers = useSignedUrls(data.map((s) => s.cover_path).filter((p): p is string => Boolean(p)));
  const coverOf = new Map(data.filter((s) => s.cover_path).map((s, i) => [s.id, covers[i] ?? null]));
  const items = storyTimeline(data, me?.couple?.startedOn ?? null, today);
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('stories:title')} />;

  return (
    <AppScreen header={header} testID="stories-screen">
      <View style={{ gap: space.xl }}>
        <Button label={t('stories:new')} icon={Plus} onPress={() => router.push('/story/edit')} testID="stories-new" />
        {isLoading ? (
          <Skeleton height={160} />
        ) : data.length === 0 ? (
          <EmptyState illustration={<IllustrationCelebrate size={150} />} title={t('stories:empty.title')} message={t('stories:empty.body')} />
        ) : null}
        {items.map((item) =>
          item.kind === 'story' ? (
            <StoryItem key={item.story.id} story={item.story as StoryWithCover} cover={coverOf.get(item.story.id) ?? null} />
          ) : (
            <MilestoneItem key={`${item.milestone.kind}-${item.milestone.value}`} milestone={item.milestone} date={item.date} />
          ),
        )}
      </View>
    </AppScreen>
  );
}
