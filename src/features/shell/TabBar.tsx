import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, useTheme } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';

import { getCalendarDay } from './calendar-day';
import { QUICK_CREATE_ENABLED, type TabId, TABS } from './modules';
import { quickCreateTarget } from './quick-create';
import { getTodoSegment } from './todo-segment';

/** Barra de abas de vidro, flutuando sobre o fundo. */
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { colors, radius, scheme, shadow, space } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', start: 0, end: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, space.md), alignItems: 'center' }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          width: '100%',
          maxWidth: 460,
          paddingHorizontal: space.gutter,
        }}
      >
        <View
          accessibilityRole="tablist"
          accessibilityLabel={t('common:tabs.label')}
          style={{
            flex: 1,
            flexDirection: 'row',
            borderRadius: radius.pill,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: colors.glassBorder,
            boxShadow: shadow.raised,
          }}
        >
          <BlurView intensity={50} tint={scheme === 'dark' ? 'dark' : 'light'} blurMethod="dimezisBlurViewSdk31Plus" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
          {state.routes.map((route, index) => {
            const tab = TABS.find((x) => x.id === route.name);
            if (!tab?.enabled) return null;
            const focused = state.index === index;
            const Icon = tab.icon;
            const label = t(`common:tabs.${tab.id}`);
            return (
              <Pressable
                key={route.key}
                testID={`tab-${tab.id}`}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  if (!focused) navigateToTab(route.key);
                }}
                style={{
                  flex: 1,
                  minHeight: Math.max(60, MIN_TOUCH),
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  margin: space.xs,
                  borderRadius: radius.pill,
                  backgroundColor: focused ? colors.surface : 'transparent',
                }}
              >
                <Icon size={22} color={focused ? colors.accentInk : colors.textMuted} strokeWidth={focused ? 2.4 : 2} />
                <Text variant="caption" style={{ color: focused ? colors.text : colors.textMuted }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {QUICK_CREATE_ENABLED ? (
          <Pressable
            testID="quick-create"
            accessibilityRole="button"
            accessibilityLabel={t('common:quickCreate')}
            onPress={() => {
              const current = state.routes[state.index]?.name as TabId | undefined;
              router.push(quickCreateTarget(current ?? 'home', getTodoSegment(), getCalendarDay()));
            }}
            style={({ pressed }) => ({
              width: 60,
              height: 60,
              marginStart: space.sm,
              borderRadius: 30,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.accent,
              boxShadow: shadow.raised,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Plus size={28} color={colors.onAccent} strokeWidth={2.6} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
