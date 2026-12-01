import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, GlassCard, Text, useTheme, useToast } from '@/design';
import { AgendaRow } from '@/features/agenda/components/AgendaRow';
import { occurrenceColor } from '@/features/agenda/labels';
import type { Occurrence } from '@/features/agenda/occurrences';
import { type People, useCategories } from '@/features/agenda/useAgenda';
import { TaskRow } from '@/features/tasks/components/TaskRow';
import { completeTask, reopenTask, restoreTask, softDeleteTask } from '@/features/tasks/tasks-repo';
import type { CivilDate } from '@/lib/dates/civil';
import type { TaskRow as Task } from '@/lib/powersync/schema';

import { todayItems } from '../today';

const MAX_ITEMS = 6;

type Props = { people: People; today: CivilDate; occurrences: Occurrence[]; tasks: Task[]; viewerTz: string; coupleId: string };

/** O que há para hoje: eventos e tarefas do dia, de quem são e se já foram feitos. */
export function TodayCard({ people, today, occurrences, tasks, viewerTz, coupleId }: Props) {
  const { t } = useTranslation();
  const { colors, scheme, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const categories = useCategories();
  const categoryMap = useMemo(() => new Map(categories.data.map((c) => [c.id, c])), [categories.data]);
  const items = useMemo(() => todayItems(occurrences, tasks, today), [occurrences, tasks, today]);
  const shown = items.slice(0, MAX_ITEMS);
  const ctx = { coupleId, userId: people.me.id, partnerId: people.partner?.id ?? null };

  const onDelete = (task: Task) => {
    softDeleteTask(db, task.id).catch(() => undefined);
    toast.show({
      message: t('tasks:form.deleted'),
      actionLabel: t('tasks:form.undo'),
      onAction: () => {
        restoreTask(db, task.id).catch(() => undefined);
      },
    });
  };

  return (
    <GlassCard testID="today-card">
      <View style={{ gap: space.md }}>
        <Text variant="title3" accessibilityRole="header">
          {t('home:today.title')}
        </Text>
        {shown.length === 0 ? (
          <View style={{ gap: space.xs }}>
            <Text>{t('home:today.empty')}</Text>
            <Text tone="muted">{t('home:today.emptyHint')}</Text>
          </View>
        ) : (
          shown.map((item) =>
            item.kind === 'event' ? (
              <AgendaRow
                key={item.occurrence.key}
                occurrence={item.occurrence}
                people={people}
                color={occurrenceColor(item.occurrence, categoryMap, people, scheme, colors)}
                viewerTz={viewerTz}
              />
            ) : (
              <TaskRow
                key={item.task.id}
                task={item.task}
                people={people}
                today={today}
                onComplete={(task) => completeTask(db, task, ctx).catch(() => undefined)}
                onReopen={(task) => reopenTask(db, task.id).catch(() => undefined)}
                onDelete={onDelete}
              />
            ),
          )
        )}
        {items.length > MAX_ITEMS ? (
          <Text variant="footnote" tone="muted">
            {t('home:today.more', { count: items.length - MAX_ITEMS })}
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Button variant="ghost" label={t('home:today.seeAgenda')} onPress={() => router.navigate('/calendar')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button variant="ghost" label={t('home:today.seeTasks')} onPress={() => router.navigate('/todo')} />
          </View>
        </View>
      </View>
    </GlassCard>
  );
}
