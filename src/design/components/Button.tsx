import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { durations, useReduceMotion } from '../motion';
import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading = false,
  disabled = false,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors, radius, sizes, space } = useTheme();
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const inactive = disabled || loading;

  const looks = {
    primary: { bg: colors.accent, pressed: colors.accentPressed, fg: colors.onAccent, border: 'transparent' },
    secondary: { bg: colors.glass, pressed: colors.skeleton, fg: colors.text, border: colors.surfaceBorder },
    ghost: { bg: 'transparent', pressed: colors.skeleton, fg: colors.accentInk, border: 'transparent' },
    danger: { bg: 'transparent', pressed: colors.skeleton, fg: colors.danger, border: colors.danger },
  };
  // Desativado fica neutro em qualquer variante (menos chamativo que o destaque apagado).
  const look = disabled
    ? { bg: colors.skeleton, pressed: colors.skeleton, fg: colors.textMuted, border: 'transparent' }
    : looks[variant];

  const press = (to: number) => {
    if (!reduceMotion) scale.set(withTiming(to, { duration: durations.quick }));
  };

  return (
    <Animated.View style={animated}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        onPressIn={() => press(0.97)}
        onPressOut={() => press(1)}
        style={({ pressed }) => [
          styles.base,
          {
            minHeight: Math.max(sizes.buttonHeight, MIN_TOUCH),
            borderRadius: radius.pill,
            paddingHorizontal: space.xxl,
            backgroundColor: pressed ? look.pressed : look.bg,
            borderColor: look.border,
          },
        ]}
      >
        <View style={[styles.row, { gap: space.sm }]}>
          {loading ? (
            <ActivityIndicator color={look.fg} />
          ) : Icon ? (
            <Icon size={20} color={look.fg} strokeWidth={2.2} />
          ) : null}
          <Text variant="button" style={{ color: look.fg }} numberOfLines={2} align="center">
            {label}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
