import { useStatus } from '@powersync/react';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, ErrorState, IconButton, IllustrationCalendar, Segmented, Skeleton, Text, useTheme } from '@/design';
import { AgendaRow } from '@/features/agenda/components/AgendaRow';
import { MonthGrid } from '@/features/agenda/components/MonthGrid';
import { occurrenceColor } from '@/features/agenda/labels';
import { buildMonth } from '@/features/agenda/model';
import { type Occurrence, occurrencesOn } from '@/features/agenda/occurrences';
import { type People, useCategories, useOccurrences, usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { setCalendarDay } from '@/features/shell/calendar-day';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { TAB_BAR_SPACE } from '@/features/shell/modules';
import { useMe } from '@/features/shell/useMe';
import { addDays, type CivilDate, monthGrid, parseCivil, startOfWeek } from '@/lib/dates/civil';
import { firstWeekday } from '@/lib/dates/week';
import { formatDayHeading, formatMonthYear, formatShortDate } from '@/lib/format';

type View3 = 'month' | 'week' | 'list';
const LIST_DAYS = 60;

export default function CalendarTab() {
  const { data, bootstrap } = useMe();
  const people = usePeople();
  if (!data?.couple || !people) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} retrying={bootstrap.isFetching} />;
  return <Calendar people={people} />;
}

function Calendar({ people }: { people: People }) {
  const { t, i18n } = useTranslation();
  const { colors, scheme, space } = useTheme();
  const tz = useViewerTz();
  const today = useToday(tz);
  const week = useMemo(() => firstWeekday(), []);
  const [view, setView] = useState<View3>('month');
  const [selected, setSelected] = useState<CivilDate>(today);
  const sel = parseCivil(selected);
  useEffect(() => {
    setCalendarDay(selected);
    return () => setCalendarDay(null);
  }, [selected]);

  const range = useMemo(() => {
    if (view === 'month') {
      const grid = monthGrid(sel.year, sel.month, week);
      return { from: grid[0] ?? selected, to: grid.at(-1) ?? selected };
    }
    if (view === 'week') {
      const from = startOfWeek(selected, week);
      return { from, to: addDays(from, 6) };
    }
    return { from: today, to: addDays(today, LIST_DAYS - 1) };
  }, [view, sel.year, sel.month, selected, today, week]);

  const { occurrences, isLoading, error, refresh } = useOccurrences(range.from, range.to);
  const categories = useCategories();
  const status = useStatus();
  const categoryMap = useMemo(() => new Map(categories.data.map((c) => [c.id, c])), [categories.data]);
  const colorOf = (o: Occurrence) => occurrenceColor(o, categoryMap, people, scheme, colors);
  const waitingFirstSync = !status.hasSynced && occurrences.length === 0;

  const shift = (delta: number) => {
    if (view === 'week') setSelected(addDays(selected, delta * 7));
    else {
      const total = sel.year * 12 + sel.month - 1 + delta;
      const year = Math.floor(total / 12);
      const month = (total % 12) + 1;
      setSelected(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`);
    }
  };

  const newEvent = (date: CivilDate) => router.push({ pathname: '/event/edit', params: { date } });
  const heading =
    view === 'week'
      ? `${formatShortDate(range.from, i18n.language)} – ${formatShortDate(range.to, i18n.language)}`
      : formatMonthYear(sel.year, sel.month, i18n.language);

  const rows = (list: Occurrence[]) =>
    list.map((o) => <AgendaRow key={o.key} occurrence={o} people={people} color={colorOf(o)} viewerTz={tz} />);

  let body;
  if (error) {
    body = (
      <ErrorState
        title={t('agenda:error.title')}
        message={t('agenda:error.body')}
        retryLabel={t('common:actions.retry')}
        onRetry={() => refresh?.()}
      />
    );
  } else if (isLoading || waitingFirstSync) {
    body = (
      <View style={{ gap: space.md }} accessibilityLabel={t('common:loading')}>
        <Skeleton height={280} radius={24} />
        <Skeleton height={64} radius={20} />
        <Skeleton height={64} radius={20} />
      </View>
    );
  } else if (view === 'month') {
    const dayList = occurrencesOn(occurrences, selected);
    body = (
      <View style={{ gap: space.xl }}>
        <MonthGrid
          testID="month-grid"
          cells={buildMonth(sel.year, sel.month, week, occurrences, today, selected)}
          firstWeekday={week}
          onSelect={setSelected}
          colorOf={colorOf}
        />
        <View style={{ gap: space.md }}>
          <Text variant="title3">{formatDayHeading(selected, i18n.language)}</Text>
          {dayList.length > 0 ? rows(dayList) : <Text tone="muted">{t('agenda:day.empty')}</Text>}
          <Button label={t('agenda:day.add')} icon={Plus} variant="secondary" onPress={() => newEvent(selected)} testID="agenda-add-day" />
        </View>
      </View>
    );
  } else if (view === 'week') {
    body = (
      <View style={{ gap: space.xl }}>
        {Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((date) => {
          const list = occurrencesOn(occurrences, date);
          return (
            <View key={date} style={{ gap: space.sm }} testID={`week-day-${date}`}>
              <Text variant="headline" tone={date === today ? 'accent' : 'default'}>
                {formatDayHeading(date, i18n.language)}
                {date === today ? ` · ${t('agenda:nav.today')}` : ''}
              </Text>
              {list.length > 0 ? rows(list) : <Text tone="muted">{t('agenda:day.free')}</Text>}
            </View>
          );
        })}
      </View>
    );
  } else {
    const days = Array.from({ length: LIST_DAYS }, (_, i) => addDays(today, i))
      .map((date) => ({ date, list: occurrencesOn(occurrences, date).filter((o) => o.startDate === date || date === today) }))
      .filter((d) => d.list.length > 0);
    body =
      days.length === 0 ? (
        <EmptyState
          illustration={<IllustrationCalendar size={150} />}
          title={t('agenda:list.emptyTitle')}
          message={t('agenda:list.emptyBody')}
          actionLabel={t('agenda:list.add')}
          onAction={() => newEvent(today)}
        />
      ) : (
        <View style={{ gap: space.xl }}>
          <Text variant="footnote" tone="muted">
            {t('agenda:list.heading')}
          </Text>
          {days.map(({ date, list }) => (
            <View key={date} style={{ gap: space.sm }}>
              <Text variant="headline">{formatDayHeading(date, i18n.language)}</Text>
              {rows(list)}
            </View>
          ))}
        </View>
      );
  }

  return (
    <AppScreen partnerLight={Boolean(people.partner)} mySlot={people.me.slot} bottomInset={TAB_BAR_SPACE} testID="calendar">
      <View style={{ gap: space.xl }}>
        <Text variant="title1" accessibilityRole="header">
          {t('agenda:title')}
        </Text>
        <Segmented
          accessibilityLabel={t('agenda:views.label')}
          options={[
            { value: 'month', label: t('agenda:views.month') },
            { value: 'week', label: t('agenda:views.week') },
            { value: 'list', label: t('agenda:views.list') },
          ]}
          value={view}
          onChange={setView}
        />
        {view !== 'list' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <IconButton
              icon={ChevronLeft}
              directional
              accessibilityLabel={t(view === 'week' ? 'agenda:nav.previousWeek' : 'agenda:nav.previousMonth')}
              onPress={() => shift(-1)}
              testID="agenda-prev"
            />
            <Text variant="title3" align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite" testID="agenda-heading">
              {heading}
            </Text>
            <IconButton
              icon={ChevronRight}
              directional
              accessibilityLabel={t(view === 'week' ? 'agenda:nav.nextWeek' : 'agenda:nav.nextMonth')}
              onPress={() => shift(1)}
              testID="agenda-next"
            />
          </View>
        ) : null}
        {view !== 'list' && selected !== today ? (
          <Button label={t('agenda:nav.today')} variant="ghost" onPress={() => setSelected(today)} testID="agenda-today" />
        ) : null}
        {body}
      </View>
    </AppScreen>
  );
}
