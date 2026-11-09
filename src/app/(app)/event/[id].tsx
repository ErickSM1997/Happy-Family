import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, ScreenHeader, Skeleton, Text, useTheme, useToast } from '@/design';
import { restoreEvent, softDeleteEvent } from '@/features/agenda/events-repo';
import { occurrenceTime, ownerLabel, remindersSummary, repeatSummary } from '@/features/agenda/labels';
import { expandOccurrences, ruleOf } from '@/features/agenda/occurrences';
import { useCategories, useEvent, usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { AppScreen } from '@/features/shell/AppScreen';
import { firstWeekday } from '@/lib/dates/week';
import { formatDayHeading } from '@/lib/format';

function Field({ label, value }: { label: string; value: string }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="footnote" tone="muted">
        {label}
      </Text>
      <Text>{value}</Text>
    </View>
  );
}

export default function EventDetail() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const people = usePeople();
  const tz = useViewerTz();
  const { data, isLoading } = useEvent(id);
  const categories = useCategories();
  const event = data[0];

  const occurrence = useMemo(() => {
    if (!event?.start_date) return null;
    const day = date ?? event.start_date;
    return expandOccurrences([event], day, day, tz).find((o) => o.occurrenceDate === day) ?? expandOccurrences([{ ...event, repeat: 'none' }], event.start_date, event.start_date, tz)[0] ?? null;
  }, [event, date, tz]);

  const close = () => router.back();
  const header = <ScreenHeader onBack={close} backLabel={t('agenda:detail.close')} />;

  if (isLoading || !people) {
    return (
      <AppScreen header={header}>
        <View style={{ gap: space.md }}>
          <Skeleton height={36} width="70%" />
          <Skeleton height={120} radius={24} />
        </View>
      </AppScreen>
    );
  }
  if (!event || event.deleted_at || !occurrence) {
    return (
      <AppScreen header={header} centered>
        <EmptyState title={t('agenda:form.notFound')} actionLabel={t('agenda:detail.close')} onAction={close} />
      </AppScreen>
    );
  }

  const category = event.category_id ? categories.data.find((c) => c.id === event.category_id) : undefined;
  const remove = async () => {
    await softDeleteEvent(db, event.id);
    router.back();
    toast.show({
      message: t('agenda:form.deleted'),
      actionLabel: t('agenda:form.undo'),
      onAction: () => {
        restoreEvent(db, event.id).catch(() => undefined);
      },
    });
  };

  return (
    <AppScreen header={header} testID="event-detail">
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="footnote" tone="muted">
            {t(`agenda:kinds.${event.kind ?? 'event'}`)}
          </Text>
          <Text variant="title1" accessibilityRole="header" testID="event-title">
            {event.title}
          </Text>
        </View>
        <GlassCard>
          <View style={{ gap: space.lg }}>
            <Field
              label={t('agenda:detail.when')}
              value={`${formatDayHeading(occurrence.startDate, i18n.language)} · ${occurrenceTime(t, occurrence, people, tz, i18n.language)}`}
            />
            {event.repeat && event.repeat !== 'none' ? (
              <Field label={t('agenda:detail.repeat')} value={repeatSummary(t, ruleOf(event), i18n.language, firstWeekday())} />
            ) : null}
            <Field label={t('agenda:detail.reminders')} value={remindersSummary(t, event.reminders ?? 0)} />
            <Field label={t('agenda:detail.owner')} value={ownerLabel(t, event.owner_id, people)} />
            {category ? <Field label={t('agenda:detail.category')} value={category.name ?? ''} /> : null}
            {event.location ? <Field label={t('agenda:detail.location')} value={event.location} /> : null}
            {event.notes ? <Field label={t('agenda:detail.notes')} value={event.notes} /> : null}
          </View>
        </GlassCard>
        <View style={{ gap: space.md }}>
          <Button
            label={t('agenda:detail.edit')}
            icon={Pencil}
            onPress={() => router.push({ pathname: '/event/edit', params: { id: event.id } })}
            testID="event-edit"
          />
          <Button label={t('agenda:detail.delete')} icon={Trash2} variant="danger" onPress={remove} testID="event-delete" />
        </View>
      </View>
    </AppScreen>
  );
}
