import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text, useTheme } from '@/design';
import { formatLongDate } from '@/lib/format';

import type { PlanWithEvent } from '../useIdeas';

export function PlanRow({ plan }: { plan: PlanWithEvent }) {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const detail = plan.done_at
    ? plan.review || t('ideas:plan.done', { date: formatLongDate(plan.done_at.slice(0, 10), i18n.language) })
    : plan.start_date
      ? plan.start_time
        ? t('ideas:plans.when', { date: formatLongDate(plan.start_date, i18n.language), time: plan.start_time.slice(0, 5) })
        : formatLongDate(plan.start_date, i18n.language)
      : plan.matched_at
        ? t('ideas:plans.fromMatch')
        : t('ideas:plans.fromUs');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plan/[id]', params: { id: plan.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${plan.title}. ${detail}`}
      testID={`plan-${plan.id}`}
      style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}
    >
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="headline">{plan.title}</Text>
        <Text variant="footnote" tone="muted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} aria-hidden />
    </Pressable>
  );
}
