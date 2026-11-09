import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text, useTheme } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';
import { type CivilDate, parseCivil } from '@/lib/dates/civil';
import { formatDayHeading, weekdayLabels } from '@/lib/format';

import type { MonthCell } from '../model';
import type { Occurrence } from '../occurrences';
import { ColorDot } from './ColorBar';

type Props = {
  cells: MonthCell[];
  firstWeekday: number;
  onSelect: (date: CivilDate) => void;
  /** Cor de cada ponto; sem isso, a grade não mostra pontos (seletor de data). */
  colorOf?: (occurrence: Occurrence) => string | 'both';
  /** Dias antes deste ficam desativados (ex.: fim antes do começo). */
  minDate?: CivilDate;
  testID?: string;
};

/** Grade do mês: dias da semana da região, hoje marcado e até três pontos por dia. */
export function MonthGrid({ cells, firstWeekday, onSelect, colorOf, minDate, testID }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radius, space } = useTheme();
  const names = weekdayLabels(i18n.language, firstWeekday, 'narrow');
  const longNames = weekdayLabels(i18n.language, firstWeekday, 'long');
  const weeks: MonthCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View testID={testID} style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row' }} aria-hidden>
        {names.map((name, i) => (
          <Text key={longNames[i]} variant="caption" tone="muted" align="center" style={{ flex: 1 }}>
            {name}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]?.date} style={{ flexDirection: 'row' }}>
          {week.map((cell) => {
            const disabled = Boolean(minDate && cell.date < minDate);
            const label = formatDayHeading(cell.date, i18n.language);
            const count = colorOf ? cell.dots.length : 0;
            const a11y = [
              count > 0 ? t('agenda:day.a11y', { date: label, count }) : colorOf ? t('agenda:day.a11yEmpty', { date: label }) : label,
              cell.isToday ? t('agenda:day.today') : null,
            ]
              .filter(Boolean)
              .join(', ');
            const textColor = cell.isSelected ? colors.onAccent : cell.inMonth ? colors.text : colors.textMuted;
            return (
              <Pressable
                key={cell.date}
                testID={`day-${cell.date}`}
                accessibilityRole="button"
                accessibilityLabel={a11y}
                accessibilityState={{ selected: cell.isSelected, disabled }}
                disabled={disabled}
                onPress={() => onSelect(cell.date)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 2, opacity: disabled ? 0.35 : 1 }}
              >
                <View
                  style={{
                    width: MIN_TOUCH,
                    minHeight: MIN_TOUCH,
                    borderRadius: radius.field,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    backgroundColor: cell.isSelected ? colors.accent : 'transparent',
                    borderWidth: cell.isToday && !cell.isSelected ? 1.5 : 0,
                    borderColor: colors.accentInk,
                  }}
                >
                  <Text variant="callout" style={{ color: textColor, opacity: cell.inMonth || cell.isSelected ? 1 : 0.7 }}>
                    {parseCivil(cell.date).day}
                  </Text>
                  {colorOf ? (
                    <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
                      {cell.dots.slice(0, 3).map((o) => (
                        <ColorDot key={o.key} color={cell.isSelected ? colors.onAccent : colorOf(o)} />
                      ))}
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
