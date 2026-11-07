import { Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type ChipOption<T extends string> = { value: T; label: string };

export type ChipGroupProps<T extends string> = {
  options: readonly ChipOption<T>[];
  value: T | null;
  /** Tocar no escolhido de novo desmarca (para campos opcionais). */
  onChange: (value: T | null) => void;
  accessibilityLabel: string;
};

/** Escolha única em pílulas (ex.: pronome). */
export function ChipGroup<T extends string>({ options, value, onChange, accessibilityLabel }: ChipGroupProps<T>) {
  const { colors, radius, space } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(selected ? null : option.value)}
            style={{
              minHeight: MIN_TOUCH,
              paddingHorizontal: space.lg,
              borderRadius: radius.pill,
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
