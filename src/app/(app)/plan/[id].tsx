import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarCheck, CalendarHeart, Check, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, IconButton, ScreenHeader, Skeleton, Text, TextField, useTheme, useToast } from '@/design';
import { finishPlan, softDeletePlan } from '@/features/ideas/ideas-repo';
import { usePlan } from '@/features/ideas/useIdeas';
import { AppScreen } from '@/features/shell/AppScreen';
import { formatLongDate } from '@/lib/format';

/** Um plano: de onde veio, quando está marcado e "como foi". */
export default function PlanDetail() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = usePlan(id);
  const plan = data[0];
  const [review, setReview] = useState('');

  const header = (
    <ScreenHeader
      onBack={() => router.back()}
      backLabel={t('common:actions.back')}
      title={t('ideas:plan.title')}
      trailing={
        plan ? (
          <IconButton
            icon={Trash2}
            accessibilityLabel={t('ideas:plan.delete')}
            onPress={async () => {
              await softDeletePlan(db, plan.id);
              toast.show({ message: t('ideas:plan.deleted'), actionLabel: t('common:actions.undo'), onAction: () => softDeletePlan(db, plan.id, false) });
              router.back();
            }}
          />
        ) : null
      }
    />
  );

  if (isLoading) {
    return (
      <AppScreen header={header}>
        <Skeleton height={200} />
      </AppScreen>
    );
  }
  if (!plan || plan.deleted_at) {
    return (
      <AppScreen header={header}>
        <EmptyState title={t('ideas:plan.notFound')} />
      </AppScreen>
    );
  }

  const when = plan.start_date
    ? plan.start_time
      ? t('ideas:plans.when', { date: formatLongDate(plan.start_date, i18n.language), time: plan.start_time.slice(0, 5) })
      : formatLongDate(plan.start_date, i18n.language)
    : null;

  return (
    <AppScreen header={header} testID="plan-detail">
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="footnote" tone="accent">
            {plan.matched_at ? t('ideas:plans.fromMatch') : plan.couple_idea_id ? t('ideas:plans.fromUs') : t('ideas:title')}
          </Text>
          <Text variant="title1">{plan.title}</Text>
          {when ? <Text tone="muted">{when}</Text> : null}
        </View>

        {plan.event_id ? (
          <Button
            variant="secondary"
            icon={CalendarCheck}
            label={t('ideas:plan.openEvent')}
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: plan.event_id ?? '' } })}
          />
        ) : (
          <Button
            icon={CalendarHeart}
            label={t('ideas:plan.schedule')}
            onPress={() => router.push({ pathname: '/plan/schedule', params: { planId: plan.id, title: plan.title ?? '' } })}
            testID="plan-schedule-open"
          />
        )}

        <GlassCard>
          <View style={{ gap: space.md }}>
            <Text variant="headline">{t('ideas:plan.howWasIt')}</Text>
            {plan.done_at ? (
              <>
                {plan.review ? <Text>{plan.review}</Text> : null}
                <Text variant="footnote" tone="muted">
                  {t('ideas:plan.done', { date: formatLongDate(plan.done_at.slice(0, 10), i18n.language) })}
                </Text>
              </>
            ) : (
              <>
                <TextField
                  label={t('ideas:plan.reviewLabel')}
                  placeholder={t('ideas:plan.reviewPlaceholder')}
                  value={review}
                  onChangeText={setReview}
                  maxLength={140}
                  testID="plan-review"
                />
                <Button icon={Check} label={t('ideas:plan.finish')} onPress={() => finishPlan(db, plan.id, review)} testID="plan-finish" />
              </>
            )}
          </View>
        </GlassCard>
      </View>
    </AppScreen>
  );
}
