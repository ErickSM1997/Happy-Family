import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { IconButton, Text, useTheme } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';
import { type CivilDate, parseCivil } from '@/lib/dates/civil';
import { firstWeekday } from '@/lib/dates/week';
import { formatLongDate, formatMonthYear } from '@/lib/format';

import { buildMonth } from '../model';
import { MonthGrid } from './MonthGrid';

type Props = {
  label: string;
  value: CivilDate;
  onChange: (date: CivilDate) => void;
  today: CivilDate;
  minDate?: CivilDate;
  error?: string | null;
  testID?: string;
};

/** Campo de data: mostra a data por extenso e abre um calendário do mês logo abaixo. */
export function DateField({ label, value, onChange, today, minDate, error, testID }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radius, space } = useTheme();
  const [open, setOpen] = useState(false);
  const initial = parseCivil(value);
  const [cursor, setCursor] = useState({ year: initial.year, month: initial.month });
  const week = firstWeekday();

  const shift = (delta: number) => {
    const total = cursor.year * 12 + cursor.month - 1 + delta;
    setCursor({ year: Math.floor(total / 12), month: (total % 12) + 1 });
  };

  return (
    <View style={{ gap: space.xs }}>
      <Text variant="footnote" tone="muted">
        {label}
      </Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatLongDate(value, i18n.language)}`}
        accessibilityHint={t('agenda:form.changeDate')}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          const p = parseCivil(value);
          setCursor({ year: p.year, month: p.month });
          setOpen((o) => !o);
        }}
        style={{
          minHeight: MIN_TOUCH + 10,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingHorizontal: space.lg,
          borderRadius: radius.field,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.surfaceBorder,
        }}
      >
        <CalendarDays size={20} color={colors.textMuted} />
        <Text style={{ flex: 1 }}>{formatLongDate(value, i18n.language)}</Text>
      </Pressable>
      {open ? (
        <View style={{ gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.surfaceBorder }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton icon={ChevronLeft} directional variant="plain" accessibilityLabel={t('agenda:nav.previousMonth')} onPress={() => shift(-1)} />
            <Text variant="headline" align="center" style={{ flex: 1 }}>
              {formatMonthYear(cursor.year, cursor.month, i18n.language)}
            </Text>
            <IconButton icon={ChevronRight} directional variant="plain" accessibilityLabel={t('agenda:nav.nextMonth')} onPress={() => shift(1)} />
          </View>
          <MonthGrid
            cells={buildMonth(cursor.year, cursor.month, week, [], today, value)}
            firstWeekday={week}
            minDate={minDate}
            onSelect={(date) => {
              onChange(date);
              setOpen(false);
            }}
          />
        </View>
      ) : null}
      {error ? (
        <Text variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
