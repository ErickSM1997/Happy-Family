import { router } from 'expo-router';
import { CalendarPlus, ListPlus, type LucideIcon, SquareCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text, useTheme } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';

/** Atalhos de criação no Início (o "+" leva para as mesmas folhas). */
export function Shortcuts() {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const items: { key: string; icon: LucideIcon; label: string; go: () => void }[] = [
    { key: 'task', icon: SquareCheck, label: t('home:shortcuts.task'), go: () => router.push('/task/edit') },
    { key: 'event', icon: CalendarPlus, label: t('home:shortcuts.event'), go: () => router.push('/event/edit') },
    { key: 'item', icon: ListPlus, label: t('home:shortcuts.item'), go: () => router.push({ pathname: '/create', params: { step: 'item' } }) },
  ];
  return (
    <View accessibilityLabel={t('home:shortcuts.label')} style={{ flexDirection: 'row', gap: space.sm }}>
      {items.map(({ key, icon: Icon, label, go }) => (
        <Pressable
          key={key}
          testID={`shortcut-${key}`}
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={go}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: MIN_TOUCH + 28,
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.xs,
            borderRadius: radius.row,
            backgroundColor: pressed ? colors.glassHighlight : colors.glass,
            borderWidth: 1,
            borderColor: colors.glassBorder,
          })}
        >
          <Icon size={22} color={colors.accentInk} />
          <Text variant="footnote" align="center">
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
