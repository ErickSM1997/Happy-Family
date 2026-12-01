import { usePowerSync, useStatus } from '@powersync/react';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, ErrorState, IllustrationTasks, Skeleton, Text, useTheme, useToast } from '@/design';
import type { People } from '@/features/agenda/useAgenda';
import { useMe } from '@/features/shell/useMe';
import type { CivilDate } from '@/lib/dates/civil';
import { firstWeekday } from '@/lib/dates/week';
import type { TaskRow as Task } from '@/lib/powersync/schema';

import { groupTasks } from '../model';
import { completeTask, reopenTask, restoreTask, softDeleteTask } from '../tasks-repo';
import { useTasks } from '../useTasks';
import { TaskRow } from './TaskRow';

const OPEN_GROUPS = ['today', 'week', 'later', 'noDate'] as const;

/** Lista de tarefas agrupada: Hoje, Esta semana, Mais adiante, Sem data e Concluídas (recolhidas). */
export function TasksPane({ people, today }: { people: People; today: CivilDate }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const status = useStatus();
  const { data, isLoading, error, refresh } = useTasks();
  const [showDone, setShowDone] = useState(false);
  const week = useMemo(() => firstWeekday(), []);
  const groups = useMemo(() => groupTasks(data, today, week), [data, today, week]);

  const ctx = me?.couple ? { coupleId: me.couple.id, userId: me.userId, partnerId: me.partner?.id ?? null } : null;
  const onComplete = (task: Task) => {
    if (ctx) completeTask(db, task, ctx).catch(() => undefined);
  };
  const onReopen = (task: Task) => {
    reopenTask(db, task.id).catch(() => undefined);
  };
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
  const newTask = () => router.push('/task/edit');

  if (error) {
    return (
      <ErrorState title={t('tasks:error.title')} message={t('tasks:error.body')} retryLabel={t('common:actions.retry')} onRetry={() => refresh?.()} />
    );
  }
  if (isLoading || (!status.hasSynced && data.length === 0)) {
    return (
      <View style={{ gap: space.md }} accessibilityLabel={t('common:loading')}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={64} radius={20} />
        ))}
      </View>
    );
  }

  const open = groups.today.length + groups.week.length + groups.later.length + groups.noDate.length;
  if (open === 0 && groups.done.length === 0) {
    return (
      <EmptyState
        illustration={<IllustrationTasks size={150} />}
        title={t('tasks:empty.title')}
        message={t('tasks:empty.body')}
        actionLabel={t('tasks:empty.action')}
        onAction={newTask}
      />
    );
  }

  const section = (key: 'today' | 'week' | 'later' | 'noDate', list: Task[]) =>
    list.length === 0 ? null : (
      <View key={key} style={{ gap: space.sm }} testID={`tasks-${key}`}>
        <Text variant="headline" accessibilityRole="header">
          {t(`tasks:groups.${key}`)}
        </Text>
        {list.map((task) => (
          <TaskRow key={task.id} task={task} people={people} today={today} onComplete={onComplete} onReopen={onReopen} onDelete={onDelete} />
        ))}
      </View>
    );

  return (
    <View style={{ gap: space.xl }}>
      {open === 0 ? <Text tone="muted">{t('tasks:empty.title')}</Text> : null}
      {OPEN_GROUPS.map((key) => section(key, groups[key]))}
      {groups.done.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Button
            variant="ghost"
            icon={showDone ? ChevronUp : ChevronDown}
            label={t('tasks:groups.done', { count: groups.done.length })}
            accessibilityHint={t(showDone ? 'tasks:groups.hideDone' : 'tasks:groups.showDone')}
            onPress={() => setShowDone((s) => !s)}
            testID="tasks-toggle-done"
          />
          {showDone
            ? groups.done.map((task) => (
                <TaskRow key={task.id} task={task} people={people} today={today} onComplete={onComplete} onReopen={onReopen} onDelete={onDelete} />
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
}
