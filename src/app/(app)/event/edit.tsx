import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Checkbox,
  ChipGroup,
  MultiChipGroup,
  ScreenHeader,
  Segmented,
  Skeleton,
  Text,
  TextField,
  useTheme,
  useToast,
} from '@/design';
import { DateField } from '@/features/agenda/components/DateField';
import { Stepper } from '@/features/agenda/components/Stepper';
import { TimeField } from '@/features/agenda/components/TimeField';
import {
  EVENT_KINDS,
  emptyEvent,
  type EventErrors,
  type EventInput,
  type EventKind,
  eventDefaults,
  eventFromRow,
  REMINDER,
  REMINDER_KEYS,
  type ReminderKey,
  restoreEvent,
  saveEvent,
  softDeleteEvent,
  validateEvent,
} from '@/features/agenda/events-repo';
import { partnerOwnerLabel } from '@/features/agenda/labels';
import type { RepeatKind } from '@/features/agenda/recurrence';
import { type People, useCategories, useEvent, usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { addDays, type CivilDate } from '@/lib/dates/civil';
import { firstWeekday } from '@/lib/dates/week';
import { weekdayLabels } from '@/lib/format';

const REPEATS: readonly RepeatKind[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];

export default function EventEditScreen() {
  const { id, date, kind } = useLocalSearchParams<{ id?: string; date?: string; kind?: EventKind }>();
  const tz = useViewerTz();
  const today = useToday(tz);
  const people = usePeople();
  const { data, isLoading } = useEvent(id);
  const { t } = useTranslation();

  if (!people || (id && isLoading)) {
    return (
      <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />}>
        <Skeleton height={300} radius={24} />
      </AppScreen>
    );
  }
  const row = id ? data[0] : undefined;
  const initial: EventInput = row
    ? eventFromRow(row, tz)
    : { ...emptyEvent(date ?? today), ...(kind && EVENT_KINDS.includes(kind) ? { kind, ...eventDefaults(kind) } : {}) };
  return <EventForm initial={initial} people={people} today={today} tz={tz} />;
}

function errorText(t: (key: string) => string, errors: EventErrors) {
  return {
    title: errors.title ? t(`agenda:form.errors.title_${errors.title}`) : null,
    startTime: errors.startTime ? t('agenda:form.errors.time_invalid') : null,
    endTime: errors.endTime ? t('agenda:form.errors.time_invalid') : null,
    end: errors.end ? t('agenda:form.errors.end_beforeStart') : null,
    until: errors.until ? t('agenda:form.errors.until_beforeStart') : null,
  };
}

function EventForm({ initial, people, today, tz }: { initial: EventInput; people: People; today: CivilDate; tz: string }) {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const categories = useCategories();
  const [input, setInput] = useState<EventInput>(initial);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const week = useMemo(() => firstWeekday(), []);
  const editing = Boolean(initial.id);

  const set = (patch: Partial<EventInput>) =>
    setInput((prev) => {
      const next = { ...prev, ...patch };
      if (next.endDate < next.startDate) next.endDate = next.startDate;
      return next;
    });

  const errors = tried ? errorText(t, validateEvent(input)) : errorText(t, {});

  const save = async () => {
    setTried(true);
    if (Object.keys(validateEvent(input)).length > 0 || !me?.couple) return;
    setSaving(true);
    try {
      await saveEvent(db, input, { coupleId: me.couple.id, userId: me.userId, timezone: tz });
      toast.show({ message: t('agenda:form.saved') });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!initial.id) return;
    const eventId = initial.id;
    await softDeleteEvent(db, eventId);
    router.dismissTo('/calendar');
    toast.show({
      message: t('agenda:form.deleted'),
      actionLabel: t('agenda:form.undo'),
      onAction: () => {
        restoreEvent(db, eventId).catch(() => undefined);
      },
    });
  };

  const ownerValue = input.ownerId === null ? 'both' : input.ownerId === people.me.id ? 'me' : 'partner';
  const ownerOptions = [
    { value: 'me' as const, label: t('agenda:owner.mine') },
    ...(people.partner ? [{ value: 'partner' as const, label: partnerOwnerLabel(t, people.partner.name, people.partner.pronoun) }] : []),
    { value: 'both' as const, label: t('agenda:owner.ours') },
  ];
  const shortDays = weekdayLabels(i18n.language, week, 'short');
  const dayOrder = Array.from({ length: 7 }, (_, i) => (week + i) % 7);
  const reminderValues = REMINDER_KEYS.filter((k) => (input.reminders & REMINDER[k]) !== 0);

  return (
    <AppScreen
      header={
        <ScreenHeader
          onBack={() => router.back()}
          backLabel={t('common:actions.back')}
          title={t(editing ? 'agenda:form.editTitle' : 'agenda:form.newTitle')}
        />
      }
      footer={<Button label={t('agenda:form.save')} onPress={save} loading={saving} testID="event-save" />}
      testID="event-form"
    >
      <View style={{ gap: space.xl }}>
        <ChipGroup
          accessibilityLabel={t('agenda:kinds.label')}
          options={EVENT_KINDS.map((k) => ({ value: k, label: t(`agenda:kinds.${k}`) }))}
          value={input.kind}
          onChange={(kind) => set(kind ? { kind, ...eventDefaults(kind) } : {})}
        />
        <TextField
          label={t('agenda:form.title')}
          placeholder={t('agenda:form.titlePlaceholder')}
          value={input.title}
          onChangeText={(title) => set({ title })}
          maxLength={120}
          error={errors.title}
          testID="event-title-input"
        />
        <Checkbox checked={input.allDay} onChange={(allDay) => set({ allDay })} label={t('agenda:form.allDay')} testID="event-all-day" />

        <View style={{ gap: space.md }}>
          <Text variant="headline">{t('agenda:form.start')}</Text>
          <DateField label={t('agenda:form.date')} value={input.startDate} onChange={(startDate) => set({ startDate })} today={today} testID="event-start-date" />
          {!input.allDay ? (
            <TimeField
              label={t('agenda:form.time')}
              placeholder={t('agenda:form.timePlaceholder')}
              value={input.startTime}
              onChange={(startTime) => set({ startTime })}
              error={errors.startTime}
              testID="event-start-time"
            />
          ) : null}
        </View>
        <View style={{ gap: space.md }}>
          <Text variant="headline">{t('agenda:form.end')}</Text>
          <DateField
            label={t('agenda:form.date')}
            value={input.endDate}
            onChange={(endDate) => set({ endDate })}
            today={today}
            minDate={input.startDate}
            error={errors.end}
            testID="event-end-date"
          />
          {!input.allDay ? (
            <TimeField
              label={t('agenda:form.time')}
              placeholder={t('agenda:form.timePlaceholder')}
              value={input.endTime}
              onChange={(endTime) => set({ endTime })}
              error={errors.endTime}
              testID="event-end-time"
            />
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('agenda:owner.label')}</Text>
          <Segmented
            accessibilityLabel={t('agenda:owner.label')}
            options={ownerOptions}
            value={ownerValue}
            onChange={(v) => set({ ownerId: v === 'both' ? null : v === 'me' ? people.me.id : (people.partner?.id ?? null) })}
          />
          {!people.partner ? (
            <Text variant="footnote" tone="muted">
              {t('agenda:owner.soloHint')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('agenda:form.category')}</Text>
          <ChipGroup
            accessibilityLabel={t('agenda:form.category')}
            options={[
              { value: 'none', label: t('agenda:form.noCategory') },
              ...categories.data.map((c) => ({ value: c.id, label: c.name ?? '' })),
            ]}
            value={input.categoryId ?? 'none'}
            onChange={(v) => set({ categoryId: !v || v === 'none' ? null : v })}
          />
          <Button label={t('agenda:form.newCategory')} icon={Plus} variant="ghost" onPress={() => router.push('/category/edit')} testID="event-new-category" />
        </View>

        <View style={{ gap: space.md }}>
          <Text variant="headline">{t('agenda:repeat.label')}</Text>
          <ChipGroup
            accessibilityLabel={t('agenda:repeat.label')}
            options={REPEATS.map((r) => ({ value: r, label: t(`agenda:repeat.${r}`) }))}
            value={input.repeat}
            onChange={(repeat) => set({ repeat: repeat ?? 'none' })}
          />
          {input.repeat !== 'none' ? (
            <View style={{ gap: space.md }}>
              <Stepper
                value={input.repeatInterval}
                min={1}
                max={99}
                onChange={(repeatInterval) => set({ repeatInterval })}
                unit={t(`agenda:repeat.units.${input.repeat}`, { count: input.repeatInterval })}
                decreaseLabel={t('agenda:repeat.decrease')}
                increaseLabel={t('agenda:repeat.increase')}
                testID="event-interval"
              />
              {input.repeat === 'weekly' ? (
                <MultiChipGroup
                  compact
                  accessibilityLabel={t('agenda:repeat.onDays')}
                  options={dayOrder.map((d, i) => ({ value: String(d), label: shortDays[i] ?? '' }))}
                  values={dayOrder.filter((d) => (input.repeatWeekdays & (1 << d)) !== 0).map(String)}
                  onChange={(values) => set({ repeatWeekdays: values.reduce((mask, v) => mask | (1 << Number(v)), 0) })}
                  testID="event-weekdays"
                />
              ) : null}
              <Checkbox
                checked={input.repeatUntil !== null}
                onChange={(on) => set({ repeatUntil: on ? addDays(input.startDate, 30) : null })}
                label={t('agenda:repeat.ends')}
              />
              {input.repeatUntil ? (
                <DateField
                  label={t('agenda:repeat.until')}
                  value={input.repeatUntil}
                  onChange={(repeatUntil) => set({ repeatUntil })}
                  today={today}
                  minDate={input.startDate}
                  error={errors.until}
                />
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('agenda:reminders.label')}</Text>
          <MultiChipGroup
            accessibilityLabel={t('agenda:reminders.label')}
            options={REMINDER_KEYS.map((k) => ({ value: k, label: t(`agenda:reminders.${k}`) }))}
            values={reminderValues}
            onChange={(values) => set({ reminders: (values as ReminderKey[]).reduce((mask, k) => mask | REMINDER[k], 0) })}
            testID="event-reminders"
          />
          {input.allDay ? (
            <Text variant="footnote" tone="muted">
              {t('agenda:reminders.allDayHint')}
            </Text>
          ) : null}
        </View>

        <TextField
          label={t('agenda:form.location')}
          placeholder={t('agenda:form.locationPlaceholder')}
          value={input.location}
          onChangeText={(location) => set({ location })}
          maxLength={200}
        />
        <TextField
          label={t('agenda:form.notes')}
          placeholder={t('agenda:form.notesPlaceholder')}
          value={input.notes}
          onChangeText={(notes) => set({ notes })}
          maxLength={2000}
          multiline
        />

        {editing ? <Button label={t('agenda:form.delete')} icon={Trash2} variant="danger" onPress={remove} testID="event-form-delete" /> : null}
      </View>
    </AppScreen>
  );
}
