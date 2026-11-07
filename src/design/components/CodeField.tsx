import { type ComponentRef, useRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { onlyDigits } from '@/lib/digits';

import { useTheme } from '../theme';
import { Text } from './Text';

export type CodeFieldProps = {
  value: string;
  onChange: (code: string) => void;
  /** Chamado quando os dígitos ficam completos (colados, digitados ou preenchidos pelo sistema). */
  onComplete?: (code: string) => void;
  accessibilityLabel: string;
  length?: number;
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
};

/**
 * Campo de código com uma caixa por dígito. Um campo de texto invisível recebe a digitação,
 * a colagem e o preenchimento automático do código que chega por e-mail ou SMS.
 */
export function CodeField({
  value,
  onChange,
  onComplete,
  accessibilityLabel,
  length = 6,
  error = false,
  disabled = false,
  autoFocus = false,
}: CodeFieldProps) {
  const { colors, radius, space, type } = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  const handleChange = (text: string) => {
    const digits = onlyDigits(text, length);
    onChange(digits);
    if (digits.length === length) onComplete?.(digits);
  };

  return (
    <Pressable
      onPress={() => input.current?.focus()}
      accessible={false}
      style={[styles.row, { gap: space.sm }]}
    >
      {Array.from({ length }, (_, i) => {
        const digit = value[i] ?? '';
        const active = !disabled && i === Math.min(value.length, length - 1);
        return (
          <View
            key={i}
            aria-hidden
            style={[
              styles.box,
              {
                borderRadius: radius.field,
                backgroundColor: colors.surface,
                borderColor: error ? colors.danger : active ? colors.accentInk : colors.surfaceBorder,
                borderWidth: error || active ? 2 : 1,
              },
            ]}
          >
            <Text variant="title2" style={{ fontFamily: type.title2.fontFamily }}>
              {digit}
            </Text>
          </View>
        );
      })}
      <TextInput
        ref={input}
        value={value}
        onChangeText={handleChange}
        accessibilityLabel={accessibilityLabel}
        autoFocus={autoFocus}
        editable={!disabled}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete={Platform.select({ android: 'sms-otp', default: 'one-time-code' })}
        caretHidden
        contextMenuHidden={false}
        style={[StyleSheet.absoluteFill, styles.hiddenInput]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  box: {
    flex: 1,
    maxWidth: 56,
    aspectRatio: 0.82,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenInput: {
    color: 'transparent',
    opacity: 0.02,
    fontSize: 1,
  },
});
