import type { LucideIcon } from 'lucide-react-native';
import { I18nManager, Pressable } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Obrigatório: é o que o leitor de tela fala. */
  accessibilityLabel: string;
  onPress: () => void;
  variant?: 'glass' | 'plain' | 'accent';
  /** Ícones de direção (setas, voltar) espelham em idiomas da direita para a esquerda. */
  directional?: boolean;
  disabled?: boolean;
  testID?: string;
};

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  variant = 'glass',
  directional = false,
  disabled = false,
  testID,
}: IconButtonProps) {
  const { colors, sizes } = useTheme();
  const look = {
    glass: { bg: colors.glass, border: colors.glassBorder, fg: colors.text },
    plain: { bg: 'transparent', border: 'transparent', fg: colors.text },
    accent: { bg: colors.accent, border: 'transparent', fg: colors.onAccent },
  }[variant];
  const size = Math.max(sizes.iconButton, MIN_TOUCH);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: look.bg,
        borderWidth: 1,
        borderColor: look.border,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        transform: directional && I18nManager.isRTL ? [{ scaleX: -1 }] : undefined,
      })}
    >
      <Icon size={sizes.icon} color={look.fg} strokeWidth={2.2} />
    </Pressable>
  );
}
