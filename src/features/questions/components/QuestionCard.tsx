import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GlassCard, Text, useTheme } from '@/design';

import { THEME_ICONS } from '../themes';
import type { DailyQuestion } from '../useDailyQuestion';
import { StreakFlame } from './StreakFlame';

/** Cartão da pergunta do dia no Início e na aba Nós: responder, aguardando o par ou ver as respostas. */
export function QuestionCard({ q }: { q: DailyQuestion }) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  if (q.status !== 'ready' || !q.question) return null;
  const ThemeIcon = THEME_ICONS[q.question.theme];
  const partner = q.partnerName ?? t('common:partnerFallback');
  const status = !q.hasPartner
    ? t('questions:solo.title')
    : q.state === 'revealed'
      ? t('questions:card.revealed')
      : q.state === 'waiting'
        ? t('questions:card.waiting', { name: partner })
        : q.partnerAnswered
          ? t('questions:card.partnerAnswered', { name: partner })
          : t('questions:card.answer');

  return (
    <GlassCard
      onPress={() => router.push('/question')}
      accessibilityLabel={`${t('questions:title')}: ${q.question.text}. ${status}`}
      testID="home-question"
    >
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <ThemeIcon size={16} color={colors.accentInk} aria-hidden />
          <Text variant="footnote" tone="accent" style={{ flex: 1 }}>
            {t('questions:title')}
          </Text>
          {q.streak.current > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <StreakFlame active size={16} />
              <Text variant="footnote">{q.streak.current}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="title3" numberOfLines={3}>
          {q.question.text}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Text variant="subhead" tone={q.state === 'answer' && q.hasPartner ? 'accent' : 'muted'} style={{ flex: 1 }}>
            {status}
          </Text>
          <ChevronRight size={18} color={colors.textMuted} aria-hidden />
        </View>
      </View>
    </GlassCard>
  );
}
