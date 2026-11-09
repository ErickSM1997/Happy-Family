import { Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import type { ChipOption } from './ChipGroup';
import { Text } from './Text';

export type MultiChipGroupProps<T extends string> = {
  options: readonly ChipOption<T>[];
  values: readonly T[];
  onChange: (values: T[]) => void;
  accessibilityLabel: string;
  /** Pílulas do mesmo tamanho (ex.: dias da semana). */
  compact?: boolean;
  testID?: string;
};

/** Várias escolhas em pílulas (ex.: lembretes, dias da semana). */
export function MultiChipGroup<T extends string>({ options, values, onChange, accessibilityLabel, compact, testID }: MultiChipGroupProps<T>) {
  const { colors, radius, space } = useTheme();
  return (
    <View accessibilityLabel={accessibilityLabel} testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {options.map((option) => {
        const selected = values.includes(option.value);
        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(selected ? values.filter((v) => v !== option.value) : [...values, option.value])}
            style={{
              minHeight: MIN_TOUCH,
              minWidth: compact ? MIN_TOUCH : undefined,
              paddingHorizontal: compact ? space.sm : space.lg,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? colors.accent : colors.glass,
              borderWidth: 1,
              borderColor: selected ? colors.accent : colors.glassBorder,
            }}
          >
            <Text variant="callout" style={{ color: selected ? colors.onAccent : colors.text }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
