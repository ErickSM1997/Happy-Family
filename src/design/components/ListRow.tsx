import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { I18nManager, Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { MIN_TOUCH } from '../tokens';
import { Text } from './Text';

export type ListRowProps = {
  title: string;
  subtitle?: string | null;
  /** Valor à direita (ex.: idioma atual). */
  value?: string | null;
  icon?: LucideIcon;
  /** Conteúdo à esquerda no lugar do ícone (ex.: avatar). */
  leading?: ReactNode;
  onPress?: () => void;
  tone?: 'default' | 'danger';
  showChevron?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function ListRow({
  title,
  subtitle,
  value,
  icon: Icon,
  leading,
  onPress,
  tone = 'default',
  showChevron = Boolean(onPress),
  accessibilityHint,
  testID,
}: ListRowProps) {
  const { colors, sizes, space } = useTheme();
  const fg = tone === 'danger' ? colors.danger : colors.text;
  const label = [title, subtitle, value].filter(Boolean).join(', ');

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => ({
        minHeight: Math.max(sizes.rowHeight, MIN_TOUCH),
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {leading ?? (Icon ? <Icon size={sizes.icon} color={fg} strokeWidth={2} /> : null)}
      <View style={{ flex: 1, gap: space.xxs }}>
        <Text variant="body" tone={tone === 'danger' ? 'danger' : 'default'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="callout" tone="muted" numberOfLines={1} style={{ maxWidth: '45%' }}>
          {value}
        </Text>
      ) : null}
      {showChevron ? (
        <ChevronRight
          size={20}
          color={colors.textMuted}
          style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
        />
      ) : null}
    </Pressable>
  );
}
