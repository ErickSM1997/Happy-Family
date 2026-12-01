import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Checkbox, ChipGroup, ScreenHeader, Segmented, Skeleton, Text, TextField, useTheme, useToast } from '@/design';
import { DateField } from '@/features/agenda/components/DateField';
import { Stepper } from '@/features/agenda/components/Stepper';
import { type People, usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import {
  restoreTask,
  saveTask,
  softDeleteTask,
  TASK_REPEATS,
  type TaskInput,
  taskFromRow,
  validateTask,
} from '@/features/tasks/tasks-repo';
import { type Effort, EFFORTS, effortWords, suggestEffort } from '@/features/tasks/effort';
import { useTask } from '@/features/tasks/useTasks';
import type { CivilDate } from '@/lib/dates/civil';

export default function TaskEditScreen() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const people = usePeople();
  const today = useToday(useViewerTz());
  const { data, isLoading } = useTask(id);
  const { t } = useTranslation();
  if (!people || (id && isLoading)) {
    return (
      <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />}>
        <Skeleton height={240} radius={24} />
      </AppScreen>
    );
  }
  const row = id ? data[0] : undefined;
  const initial: TaskInput = row
    ? taskFromRow(row)
    : { title: '', note: '', assigneeId: null, dueDate: date ?? null, repeat: 'none', repeatInterval: 1, effort: 2, rotation: 'none' };
  return <TaskForm initial={initial} people={people} today={today} />;
}

function TaskForm({ initial, people, today }: { initial: TaskInput; people: People; today: CivilDate }) {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [input, setInput] = useState(initial);
  // Tarefa nova: o peso acompanha o título até a pessoa escolher um.
  const [effortChosen, setEffortChosen] = useState(Boolean(initial.id));
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const editing = Boolean(initial.id);
  const set = (patch: Partial<TaskInput>) => setInput((prev) => ({ ...prev, ...patch }));
  const errors = tried ? validateTask(input) : {};

  const save = async () => {
    setTried(true);
    if (Object.keys(validateTask(input)).length > 0 || !me?.couple) return;
    setSaving(true);
    try {
      await saveTask(db, input, { coupleId: me.couple.id, userId: me.userId, partnerId: me.partner?.id ?? null });
      toast.show({ message: t('tasks:form.saved') });
      router.back();
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!initial.id) return;
    const taskId = initial.id;
    await softDeleteTask(db, taskId);
    router.dismissTo('/todo');
    toast.show({
      message: t('tasks:form.deleted'),
      actionLabel: t('tasks:form.undo'),
      onAction: () => {
        restoreTask(db, taskId).catch(() => undefined);
      },
    });
  };

  const assignee = input.assigneeId === null ? 'both' : input.assigneeId === people.me.id ? 'me' : 'partner';
  const assigneeOptions = [
    { value: 'me' as const, label: t('tasks:assignee.mine') },
    ...(people.partner ? [{ value: 'partner' as const, label: people.partner.name ?? t('common:partnerFallback') }] : []),
    { value: 'both' as const, label: t('tasks:assignee.both') },
  ];

  return (
    <AppScreen
      header={
        <ScreenHeader
          onBack={() => router.back()}
          backLabel={t('common:actions.back')}
          title={t(editing ? 'tasks:form.editTitle' : 'tasks:form.newTitle')}
        />
      }
      footer={<Button label={t('tasks:form.save')} onPress={save} loading={saving} testID="task-save" />}
      testID="task-form"
    >
      <View style={{ gap: space.xl }}>
        <TextField
          label={t('tasks:form.title')}
          placeholder={t('tasks:form.titlePlaceholder')}
          value={input.title}
          onChangeText={(title) => set(effortChosen ? { title } : { title, effort: suggestEffort(title, effortWords(i18n.language)) })}
          maxLength={120}
          error={errors.title ? t(`tasks:form.errors.title_${errors.title}`) : null}
          testID="task-title-input"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('tasks:assignee.label')}</Text>
          <Segmented
            accessibilityLabel={t('tasks:assignee.label')}
            options={assigneeOptions}
            value={assignee}
            onChange={(v) => set({ assigneeId: v === 'both' ? null : v === 'me' ? people.me.id : (people.partner?.id ?? null) })}
          />
          {!people.partner ? (
            <Text variant="footnote" tone="muted">
              {t('tasks:assignee.soloHint')}
            </Text>
          ) : null}
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('tasks:effort.label')}</Text>
          <Segmented
            accessibilityLabel={t('tasks:effort.label')}
            options={EFFORTS.map((e) => ({ value: String(e), label: t(`tasks:effort.levels.${e}`) }))}
            value={String(input.effort)}
            onChange={(v) => {
              setEffortChosen(true);
              set({ effort: Number(v) as Effort });
            }}
          />
          <Text variant="footnote" tone="muted">
            {t('tasks:effort.hint')}
          </Text>
        </View>
        <View style={{ gap: space.md }}>
          <Checkbox
            checked={input.dueDate !== null}
            onChange={(on) => set(on ? { dueDate: today } : { dueDate: null, repeat: 'none' })}
            label={t('tasks:form.hasDate')}
            testID="task-has-date"
          />
          {input.dueDate ? (
            <DateField label={t('tasks:form.date')} value={input.dueDate} onChange={(dueDate) => set({ dueDate })} today={today} testID="task-date" />
          ) : null}
        </View>
        <View style={{ gap: space.md }}>
          <Text variant="headline">{t('tasks:form.repeat')}</Text>
          <ChipGroup
            accessibilityLabel={t('tasks:form.repeat')}
            options={TASK_REPEATS.map((r) => ({ value: r, label: t(`tasks:form.repeatOptions.${r}`) }))}
            value={input.repeat}
            onChange={(repeat) => set({ repeat: repeat ?? 'none', ...(repeat && repeat !== 'none' && !input.dueDate ? { dueDate: today } : {}) })}
          />
          {input.repeat !== 'none' ? (
            <Stepper
              value={input.repeatInterval}
              min={1}
              max={99}
              onChange={(repeatInterval) => set({ repeatInterval })}
              unit={t(`agenda:repeat.units.${input.repeat}`, { count: input.repeatInterval })}
              decreaseLabel={t('agenda:repeat.decrease')}
              increaseLabel={t('agenda:repeat.increase')}
            />
          ) : null}
          {input.repeat !== 'none' && people.partner ? (
            <View style={{ gap: space.xs }}>
              <Checkbox
                checked={input.rotation === 'alternate'}
                onChange={(on) => set({ rotation: on ? 'alternate' : 'none' })}
                label={t('tasks:rotation.label')}
                testID="task-rotation"
              />
              <Text variant="footnote" tone="muted">
                {t('tasks:rotation.hint', { name: people.partner.name ?? t('common:partnerFallback') })}
              </Text>
            </View>
          ) : null}
          {errors.dueDate ? (
            <Text variant="footnote" tone="danger">
              {t('tasks:form.errors.dueDate_requiredForRepeat')}
            </Text>
          ) : null}
        </View>
        <TextField
          label={t('tasks:form.note')}
          placeholder={t('tasks:form.notePlaceholder')}
          value={input.note}
          onChangeText={(note) => set({ note })}
          maxLength={2000}
          multiline
        />
        {editing ? <Button label={t('tasks:form.delete')} icon={Trash2} variant="danger" onPress={remove} testID="task-form-delete" /> : null}
      </View>
    </AppScreen>
  );
}
