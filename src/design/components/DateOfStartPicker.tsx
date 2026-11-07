import { type ReactNode, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type DateOfStartPickerLabels = {
  chooseYear: string;
  chooseMonth: string;
  chooseDay: string;
  year: string;
  month: string;
  day: string;
  /** Rótulo da década, ex.: (1970) => "Anos 1970". */
  decade: (start: number) => string;
};

export type DateOfStartPickerProps = {
  /** Data escolhida (AAAA-MM-DD) ou null. */
  value: string | null;
  onChange: (date: string) => void;
  /** "Hoje" no fuso do casal (AAAA-MM-DD): nada depois disso pode ser escolhido. */
  today: string;
  locale: string;
  labels: DateOfStartPickerLabels;
  minYear?: number;
};

const STEP = { year: 'year', month: 'month', day: 'day' } as const;
type Step = (typeof STEP)[keyof typeof STEP];

const pad = (n: number) => String(n).padStart(2, '0');

function parseDate(date: string): { y: number; m: number; d: number } {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return { y, m, d };
}

const utc = (y: number, m: number, d = 1) => new Date(Date.UTC(y, m - 1, d));
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/**
 * Data de início do casal em três passos (ano → mês → dia). As décadas deixam 1970 a dois toques;
 * nada depois de hoje pode ser escolhido.
 */
export function DateOfStartPicker({ value, onChange, today, locale, labels, minYear = 1940 }: DateOfStartPickerProps) {
  const { colors, radius, space } = useTheme();
  const now = parseDate(today);
  const initial = value ? parseDate(value) : null;
  const [year, setYear] = useState<number | null>(initial?.y ?? null);
  const [month, setMonth] = useState<number | null>(initial?.m ?? null);
  const [step, setStep] = useState<Step>(initial ? STEP.day : STEP.year);
  const [decade, setDecade] = useState(Math.floor((initial?.y ?? now.y) / 10) * 10);

  const format = useMemo(
    () => ({
      month: new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }),
      monthYear: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      full: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    }),
    [locale],
  );

  const decades: number[] = [];
  for (let start = Math.floor(now.y / 10) * 10; start >= Math.floor(minYear / 10) * 10; start -= 10) decades.push(start);

  const years: number[] = [];
  for (let y = decade; y < decade + 10; y++) if (y >= minYear && y <= now.y) years.push(y);

  const selected = value ? parseDate(value) : null;

  const crumb = (target: Step, label: string, shown: string | null, enabled: boolean) => {
    const active = step === target;
    return (
      <Pressable
        key={target}
        accessibilityRole="button"
        accessibilityLabel={shown ? `${label}, ${shown}` : label}
        accessibilityState={{ selected: active, disabled: !enabled }}
        disabled={!enabled}
        onPress={() => setStep(target)}
        style={{
          flex: 1,
          minHeight: MIN_TOUCH,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.sm,
          backgroundColor: active ? colors.surface : 'transparent',
          borderWidth: 1,
          borderColor: active ? colors.surfaceBorder : 'transparent',
        }}
      >
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        {shown ? (
          <Text variant="headline" numberOfLines={1}>
            {shown}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  const cell = (key: string | number, label: string, text: string, onPress: () => void, opts: { disabled?: boolean; selected?: boolean } = {}) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(opts.disabled), selected: Boolean(opts.selected) }}
      disabled={opts.disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: MIN_TOUCH + 4,
        borderRadius: radius.field,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: opts.selected ? colors.accent : pressed ? colors.skeleton : colors.glass,
        borderWidth: 1,
        borderColor: opts.selected ? colors.accent : colors.glassBorder,
        opacity: opts.disabled ? 0.35 : 1,
      })}
    >
      <Text variant="headline" style={{ color: opts.selected ? colors.onAccent : colors.text }}>
        {text}
      </Text>
    </Pressable>
  );

  const grid = (columns: number, cells: ReactNode[]) => {
    const rows: ReactNode[][] = [];
    for (let i = 0; i < cells.length; i += columns) rows.push(cells.slice(i, i + columns));
    return (
      <View style={{ gap: space.sm }}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap: space.sm }}>
            {row}
            {Array.from({ length: columns - row.length }, (_, i) => (
              <View key={`spacer-${i}`} style={{ flex: 1 }} />
            ))}
          </View>
        ))}
      </View>
    );
  };

  return (
    <View style={{ gap: space.lg }}>
      <View
        style={{
          flexDirection: 'row',
          gap: space.xs,
          padding: space.xs,
          borderRadius: radius.pill,
          backgroundColor: colors.glass,
          borderWidth: 1,
          borderColor: colors.glassBorder,
        }}
      >
        {crumb(STEP.year, labels.year, year ? String(year) : null, true)}
        {crumb(STEP.month, labels.month, year && month ? capitalize(format.month.format(utc(year, month))) : null, year !== null)}
        {crumb(
          STEP.day,
          labels.day,
          selected && selected.y === year && selected.m === month ? String(selected.d) : null,
          year !== null && month !== null,
        )}
      </View>

      {step === STEP.year ? (
        <View style={{ gap: space.md }}>
          <Text variant="title3">{labels.chooseYear}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {decades.map((start) => {
              const active = start === decade;
              return (
                <Pressable
                  key={start}
                  accessibilityRole="button"
                  accessibilityLabel={labels.decade(start)}
                  accessibilityState={{ selected: active }}
                  onPress={() => setDecade(start)}
                  style={{
                    minHeight: MIN_TOUCH,
                    paddingHorizontal: space.lg,
                    borderRadius: radius.pill,
                    justifyContent: 'center',
                    backgroundColor: active ? colors.surface : 'transparent',
                    borderWidth: 1,
                    borderColor: active ? colors.accentInk : colors.glassBorder,
                  }}
                >
                  <Text variant="callout" tone={active ? 'default' : 'muted'}>
                    {labels.decade(start)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {grid(
            5,
            years.map((y) =>
              cell(y, String(y), String(y), () => {
                setYear(y);
                if (y === now.y && month !== null && month > now.m) setMonth(null);
                setStep(STEP.month);
              }, { selected: y === year }),
            ),
          )}
        </View>
      ) : null}

      {step === STEP.month && year !== null ? (
        <View style={{ gap: space.md }}>
          <Text variant="title3">{labels.chooseMonth}</Text>
          {grid(
            3,
            Array.from({ length: 12 }, (_, i) => i + 1).map((m) =>
              cell(
                m,
                format.monthYear.format(utc(year, m)),
                capitalize(format.month.format(utc(year, m))),
                () => {
                  setMonth(m);
                  setStep(STEP.day);
                },
                { disabled: year === now.y && m > now.m, selected: m === month },
              ),
            ),
          )}
        </View>
      ) : null}

      {step === STEP.day && year !== null && month !== null ? (
        <View style={{ gap: space.md }}>
          <Text variant="title3">{labels.chooseDay}</Text>
          {grid(
            7,
            Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1).map((d) =>
              cell(
                d,
                format.full.format(utc(year, month, d)),
                String(d),
                () => onChange(`${year}-${pad(month)}-${pad(d)}`),
                {
                  disabled: year === now.y && month === now.m && d > now.d,
                  selected: selected?.y === year && selected.m === month && selected.d === d,
                },
              ),
            ),
          )}
        </View>
      ) : null}
    </View>
  );
}
