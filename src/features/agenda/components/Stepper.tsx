import { Minus, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { IconButton, Text, useTheme } from '@/design';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Texto ao lado do número (ex.: "semanas"). */
  unit: string;
  decreaseLabel: string;
  increaseLabel: string;
  testID?: string;
};

/** − 2 semanas + */
export function Stepper({ value, min, max, onChange, unit, decreaseLabel, increaseLabel, testID }: Props) {
  const { space } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <IconButton icon={Minus} accessibilityLabel={decreaseLabel} disabled={value <= min} onPress={() => onChange(Math.max(min, value - 1))} />
      <Text variant="headline" accessibilityLiveRegion="polite" style={{ minWidth: 24, textAlign: 'center' }}>
        {value}
      </Text>
      <IconButton icon={Plus} accessibilityLabel={increaseLabel} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))} />
      <Text tone="muted">{unit}</Text>
    </View>
  );
}
