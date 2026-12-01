import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { BellRing, Check, Pencil, RotateCcw, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, ScreenHeader, Skeleton, Text, useTheme, useToast } from '@/design';
import { usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { assigneeLabel, dueLabel, nudgeMessage } from '@/features/tasks/labels';
import { nudgeState } from '@/features/tasks/model';
import { completeTask, nudgeTask, reopenTask, restoreTask, softDeleteTask } from '@/features/tasks/tasks-repo';
import { useTask, useTaskNudges } from '@/features/tasks/useTasks';
import { minutesToTime, zonedParts } from '@/lib/dates/zone';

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

/** Relógio que anda a cada 30 s (libera a cutucada quando passa 1 hora). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function TaskDetail() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = usePeople();
  const { data: me } = useMe();
  const tz = useViewerTz();
  const today = useToday(tz);
  const now = useNow();
  const { data, isLoading } = useTask(id);
  const nudges = useTaskNudges(id);
  const task = data[0];
  const close = () => router.back();
  const header = <ScreenHeader onBack={close} backLabel={t('tasks:detail.close')} />;

  if (isLoading || !people || !me?.couple) {
    return (
      <AppScreen header={header}>
        <Skeleton height={140} radius={24} />
      </AppScreen>
    );
  }
  if (!task || task.deleted_at) {
    return (
      <AppScreen header={header} centered>
        <EmptyState title={t('tasks:form.notFound')} actionLabel={t('tasks:detail.close')} onAction={close} />
      </AppScreen>
    );
  }

  const ctx = { coupleId: me.couple.id, userId: me.userId, partnerId: me.partner?.id ?? null };
  const title = task.title ?? '';
  const partner = people.partner;
  const canNudgeTask = Boolean(partner) && !task.done_at && task.assignee_id !== people.me.id;
  const state = nudgeState(nudges.data, now);
  const due = dueLabel(t, task.due_date, today, i18n.language);
  const creator =
    task.created_by === people.me.id ? t('tasks:assignee.me') : partner && task.created_by === partner.id ? (partner.name ?? '') : null;

  const remove = async () => {
    await softDeleteTask(db, task.id);
    router.back();
    toast.show({
      message: t('tasks:form.deleted'),
      actionLabel: t('tasks:form.undo'),
      onAction: () => {
        restoreTask(db, task.id).catch(() => undefined);
      },
    });
  };
  const nudge = async () => {
    await nudgeTask(db, task, ctx);
    toast.show({ message: t('tasks:nudge.sent') });
  };

  return (
    <AppScreen header={header} testID="task-detail">
      <View style={{ gap: space.xl }}>
        <Text variant="title1" accessibilityRole="header" testID="task-title">
          {title}
        </Text>
        <GlassCard>
          <View style={{ gap: space.lg }}>
            <Field
              label={t('tasks:detail.status')}
              value={
                task.done_at
                  ? task.done_by === people.me.id
                    ? t('tasks:row.doneByMe')
                    : t('tasks:row.doneBy', { name: partner?.name ?? t('common:partnerFallback') })
                  : t('tasks:detail.open')
              }
            />
            <Field label={t('tasks:detail.assignee')} value={assigneeLabel(t, task.assignee_id, people)} />
            <Field label={t('tasks:detail.due')} value={due?.text ?? t('tasks:detail.noDue')} />
            {task.repeat && task.repeat !== 'none' ? (
              <Field
                label={t('tasks:detail.repeat')}
                value={t(`agenda:repeat.summary.${task.repeat}`, { count: task.repeat_interval ?? 1 })}
              />
            ) : null}
            {task.note ? <Field label={t('tasks:detail.note')} value={task.note} /> : null}
            {creator ? <Field label={t('tasks:detail.createdBy')} value={creator} /> : null}
          </View>
        </GlassCard>

        {canNudgeTask ? (
          <View style={{ gap: space.sm }}>
            <Button
              variant="secondary"
              icon={BellRing}
              label={partner?.name ? t('tasks:nudge.button', { name: partner.name }) : t('tasks:nudge.buttonFallback')}
              disabled={!state.canNudge}
              onPress={nudge}
              testID="task-nudge"
            />
            <Text variant="footnote" tone="muted" accessibilityLiveRegion="polite" testID="task-nudge-hint">
              {state.canNudge || state.nextAtMs === null
                ? t('tasks:nudge.preview', { message: nudgeMessage(t, state.nextLevel, title) })
                : t('tasks:nudge.wait', { time: minutesToTime(zonedParts(state.nextAtMs, tz).minutes) })}
            </Text>
          </View>
        ) : null}

        <View style={{ gap: space.md }}>
          {task.done_at ? (
            <Button label={t('tasks:detail.reopen')} icon={RotateCcw} variant="secondary" onPress={() => reopenTask(db, task.id)} testID="task-reopen" />
          ) : (
            <Button
              label={t('tasks:detail.complete')}
              icon={Check}
              onPress={async () => {
                await completeTask(db, task, ctx);
                toast.show({ message: t('tasks:form.completed') });
                router.back();
              }}
              testID="task-complete"
            />
          )}
          <Button
            label={t('tasks:detail.edit')}
            icon={Pencil}
            variant="secondary"
            onPress={() => router.push({ pathname: '/task/edit', params: { id: task.id } })}
            testID="task-edit"
          />
          <Button label={t('tasks:detail.delete')} icon={Trash2} variant="danger" onPress={remove} testID="task-delete" />
        </View>
      </View>
    </AppScreen>
  );
}
