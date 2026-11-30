import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, EmptyState, GlassCard, IllustrationLists, ScreenHeader, Skeleton, Text, useTheme } from '@/design';
import { pollState } from '@/features/polls/model';
import { type PollWithVote, usePolls } from '@/features/polls/usePolls';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

function PollItem({ poll, status }: { poll: PollWithVote; status: string }) {
  const { colors, space } = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/poll/[id]', params: { id: poll.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${poll.question}. ${status}`}
      testID={`poll-${poll.id}`}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}
    >
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="headline">{poll.question}</Text>
        <Text variant="footnote" tone="muted">
          {status}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} aria-hidden />
    </Pressable>
  );
}

/** Enquetes do casal: esperando o meu voto, esperando o par e resultados. */
export default function Polls() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data: me } = useMe();
  const { data, isLoading } = usePolls();
  const mySlot = me?.couple?.mySlot ?? 1;
  const partner = me?.partner?.name ?? t('common:partnerFallback');
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('polls:title')} />;

  if (me && !me.partner) {
    return (
      <AppScreen header={header} testID="polls-screen">
        <EmptyState
          illustration={<IllustrationLists size={150} />}
          title={t('polls:solo.title')}
          message={t('polls:solo.body')}
          actionLabel={t('polls:solo.cta')}
          onAction={() => router.push('/invite')}
        />
      </AppScreen>
    );
  }

  const groups = [
    { key: 'vote', title: t('polls:list.needsVote'), items: data.filter((p) => pollState(p, p.my_option ? { option_id: p.my_option } : null, mySlot) === 'vote') },
    { key: 'waiting', title: t('polls:list.waiting', { name: partner }), items: data.filter((p) => !p.closed_at && p.my_option) },
    { key: 'results', title: t('polls:list.results'), items: data.filter((p) => p.closed_at) },
  ].filter((g) => g.items.length > 0);

  return (
    <AppScreen header={header} testID="polls-screen">
      <View style={{ gap: space.xl }}>
        <Button label={t('polls:list.new')} icon={Plus} onPress={() => router.push('/poll/new')} testID="polls-new" />
        {isLoading ? (
          <Skeleton height={120} />
        ) : groups.length === 0 ? (
          <EmptyState illustration={<IllustrationLists size={150} />} title={t('polls:list.empty.title')} message={t('polls:list.empty.body')} />
        ) : (
          groups.map((group) => (
            <View key={group.key} style={{ gap: space.sm }}>
              <Text variant="footnote" tone="muted">
                {group.title}
              </Text>
              <GlassCard>
                <View>
                  {group.items.map((poll) => (
                    <PollItem key={poll.id} poll={poll} status={group.title} />
                  ))}
                </View>
              </GlassCard>
            </View>
          ))
        )}
      </View>
    </AppScreen>
  );
}
