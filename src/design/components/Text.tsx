import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../theme';
import { LARGE_TEXT_VARIANTS, type TypeVariant } from '../tokens';

export type TextTone = 'default' | 'muted' | 'accent' | 'danger' | 'success' | 'onAccent' | 'onDanger' | 'person1' | 'person2';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: TextTone;
  align?: 'start' | 'center' | 'end';
};

const ALIGN = { start: 'left', center: 'center', end: 'right' } as const;

/** Texto com a escala e as cores do tema. Títulos viram cabeçalhos para o leitor de tela. */
export function Text({ variant = 'body', tone = 'default', align, style, ...rest }: TextProps) {
  const { colors, type } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    accent: colors.accentInk,
    danger: colors.danger,
    success: colors.success,
    onAccent: colors.onAccent,
    onDanger: colors.onDanger,
    person1: colors.person1Ink,
    person2: colors.person2Ink,
  }[tone];
  const isHeading = LARGE_TEXT_VARIANTS.includes(variant);
  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={isHeading ? 1.5 : 2}
      style={[type[variant], { color }, align ? { textAlign: ALIGN[align] } : null, style]}
      {...rest}
    />
  );
}
