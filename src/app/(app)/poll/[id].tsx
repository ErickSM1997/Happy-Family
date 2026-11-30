import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Dices, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, EmptyState, GlassCard, IconButton, ScreenHeader, Skeleton, Text, useReduceMotion, useTheme, useToast } from '@/design';
import { pollState } from '@/features/polls/model';
import { DrawOfflineError, drawPoll } from '@/features/polls/polls-api';
import { castVote, softDeletePoll } from '@/features/polls/polls-repo';
import { usePoll } from '@/features/polls/usePolls';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { useOnline } from '@/lib/network';

/** Pausas do "sorteio" na tela: começa rápido e vai desacelerando até parar na opção sorteada. */
const DRAW_STEPS = [80, 90, 100, 120, 140, 170, 210, 260, 320];

export default function PollDetail() {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const online = useOnline();
  const reduceMotion = useReduceMotion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: me } = useMe();
  const { poll, options, myVote, isLoading } = usePoll(id);
  const [drawnHere, setDrawnHere] = useState<string | null>(null);
  const [spinning, setSpinning] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const header = (
    <ScreenHeader
      onBack={() => router.back()}
      backLabel={t('common:actions.back')}
      title={t('polls:title')}
      trailing={
        poll ? (
          <IconButton
            icon={Trash2}
            accessibilityLabel={t('polls:delete')}
            onPress={async () => {
              await softDeletePoll(db, poll.id);
              toast.show({
                message: t('polls:deleted'),
                actionLabel: t('common:actions.undo'),
                onAction: () => softDeletePoll(db, poll.id, false),
              });
              router.back();
            }}
          />
        ) : null
      }
    />
  );

  if (isLoading || !me?.couple) {
    return (
      <AppScreen header={header}>
        <Skeleton height={220} />
      </AppScreen>
    );
  }
  if (!poll || poll.deleted_at) {
    return (
      <AppScreen header={header}>
        <EmptyState title={t('polls:notFound')} />
      </AppScreen>
    );
  }

  const mySlot = me.couple.mySlot;
  const partner = me.partner?.name ?? t('common:partnerFallback');
  const state = pollState(poll, myVote, mySlot);
  const drawnId = poll.drawn_option_id ?? drawnHere;
  const shown = state === 'tie' && drawnId ? 'drawn' : state;
  const myOption = myVote?.option_id ?? null;
  const partnerOption = poll.closed_at ? (mySlot === 1 ? poll.vote_2_option : poll.vote_1_option) : null;
  const winner = shown === 'agreed' ? poll.vote_1_option : shown === 'drawn' ? drawnId : null;
  const labelOf = (optionId: string | null) => options.find((o) => o.id === optionId)?.label ?? '';
  const voting = state === 'vote' || state === 'waiting';

  const vote = async (optionId: string) => {
    await castVote(db, { pollId: poll.id, coupleId: poll.couple_id ?? me.couple?.id ?? '', userId: me.userId, optionId });
    toast.show({ message: t('polls:vote.saved') });
  };

  const draw = async () => {
    setDrawing(true);
    try {
      const result = await drawPoll(poll.id);
      const pair = [poll.vote_1_option, poll.vote_2_option].filter((o): o is string => Boolean(o));
      if (reduceMotion || pair.length < 2) {
        setDrawnHere(result);
        return;
      }
      let elapsed = 0;
      DRAW_STEPS.forEach((step, i) => {
        elapsed += step;
        timers.current.push(setTimeout(() => setSpinning(pair[i % 2] ?? null), elapsed));
      });
      timers.current.push(
        setTimeout(() => {
          setSpinning(null);
          setDrawnHere(result);
        }, elapsed + 380),
      );
    } catch (error) {
      toast.show({ message: error instanceof DrawOfflineError ? t('polls:result.drawOffline') : t('polls:result.drawError') });
    } finally {
      setDrawing(false);
    }
  };

  return (
    <AppScreen header={header} testID="poll-screen">
      <View style={{ gap: space.xl }}>
        <Text variant="title2">{poll.question}</Text>

        <View style={{ gap: space.md }}>
          {options.map((option) => {
            const mine = option.id === myOption;
            const highlighted = spinning ? option.id === spinning : option.id === winner;
            const voters = [
              mine && !voting ? t('polls:result.you') : null,
              option.id === partnerOption ? partner : null,
            ].filter(Boolean);
            return (
              <Pressable
                key={option.id}
                disabled={!voting}
                onPress={() => vote(option.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: mine, disabled: !voting }}
                accessibilityLabel={
                  voting
                    ? mine
                      ? t('polls:vote.a11ySelected', { label: option.label })
                      : t('polls:vote.a11yOption', { label: option.label })
                    : `${option.label}${voters.length ? `: ${voters.join(', ')}` : ''}`
                }
                testID={`poll-option-${option.position}`}
                style={{
                  minHeight: 56,
                  borderRadius: radius.card,
                  borderWidth: highlighted || (voting && mine) ? 2 : 1,
                  borderColor: highlighted || (voting && mine) ? colors.accentInk : colors.surfaceBorder,
                  backgroundColor: highlighted ? colors.glassHighlight : colors.surface,
                  paddingHorizontal: space.lg,
                  paddingVertical: space.md,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                }}
              >
                <Text variant="headline" style={{ flex: 1 }}>
                  {option.label}
                </Text>
                {voting && mine ? <Check size={20} color={colors.accentInk} aria-hidden /> : null}
                {!voting && voters.length ? (
                  <Text variant="footnote" tone="muted">
                    {voters.join(' · ')}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {state === 'vote' ? (
          <Text tone="muted">{t('polls:vote.hint', { name: partner })}</Text>
        ) : state === 'waiting' ? (
          <GlassCard>
            <View style={{ gap: space.xs }}>
              <Text variant="headline">{t('polls:vote.waiting', { name: partner })}</Text>
              <Text tone="muted">{t('polls:vote.change', { name: partner })}</Text>
            </View>
          </GlassCard>
        ) : shown === 'agreed' ? (
          <GlassCard testID="poll-result">
            <View style={{ gap: space.xs }}>
              <Text variant="subhead" tone="muted">
                {t('polls:result.agreed')}
              </Text>
              <Text variant="title2">{labelOf(winner)}</Text>
            </View>
          </GlassCard>
        ) : shown === 'drawn' && !spinning ? (
          <GlassCard testID="poll-result">
            <View style={{ gap: space.xs }}>
              <Text variant="subhead" tone="muted">
                {t('polls:result.drawn')}
              </Text>
              <Text variant="title2">{labelOf(winner)}</Text>
            </View>
          </GlassCard>
        ) : (
          <GlassCard testID="poll-tie">
            <View style={{ gap: space.md }}>
              <Text variant="headline">{t('polls:result.tie')}</Text>
              <Text tone="muted">{online ? t('polls:result.tieBody') : t('polls:result.drawOffline')}</Text>
              <Button
                label={t('polls:result.draw')}
                icon={Dices}
                onPress={draw}
                loading={drawing || Boolean(spinning)}
                disabled={!online}
                testID="poll-draw"
              />
            </View>
          </GlassCard>
        )}
      </View>
    </AppScreen>
  );
}
