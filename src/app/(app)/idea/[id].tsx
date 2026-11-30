import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarHeart, Heart, HeartOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, ScreenHeader, Skeleton, useTheme } from '@/design';
import { ideaContent } from '@/features/ideas/catalog';
import { IdeaCardBody } from '@/features/ideas/components/IdeaCard';
import { swipeIdea } from '@/features/ideas/ideas-repo';
import { useIdeaCard, useMySwipes } from '@/features/ideas/useIdeas';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

/** Um cartão do catálogo: por que funciona, como fazer, curtir e agendar. */
export default function IdeaDetail() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: me } = useMe();
  const { data, isLoading } = useIdeaCard(id);
  const swipes = useMySwipes();
  const card = data[0];
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />;

  if (isLoading || !me?.couple) {
    return (
      <AppScreen header={header}>
        <Skeleton height={260} />
      </AppScreen>
    );
  }
  if (!card) {
    return (
      <AppScreen header={header}>
        <EmptyState title={t('ideas:detail.notFound')} />
      </AppScreen>
    );
  }
  const liked = swipes.data.some((s) => String(s.idea_id) === card.id && s.liked);
  const title = ideaContent(card, i18n.language).title;
  const couple = me.couple;

  return (
    <AppScreen header={header} testID="idea-detail">
      <View style={{ gap: space.xl }}>
        <GlassCard>
          <IdeaCardBody card={card} />
        </GlassCard>
        {me.partner ? (
          <View style={{ gap: space.md }}>
            <Button
              icon={CalendarHeart}
              label={t('ideas:detail.schedule')}
              onPress={() => router.push({ pathname: '/plan/schedule', params: { ideaId: card.id, title } })}
              testID="idea-schedule"
            />
            <Button
              variant="secondary"
              icon={liked ? HeartOff : Heart}
              label={liked ? t('ideas:detail.unlike') : t('ideas:detail.like')}
              onPress={() => swipeIdea(db, { coupleId: couple.id, userId: me.userId, ideaId: Number(card.id), liked: !liked })}
              testID="idea-like-toggle"
            />
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}
