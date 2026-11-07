import { type ComponentRef, type ComponentType, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import {
  IllustrationHome,
  IllustrationPlan,
  IllustrationPrivacy,
  IllustrationRitual,
  Text,
  useTheme,
} from '@/design';

const SLIDES: readonly { key: 'slide1' | 'slide2' | 'slide3' | 'slide4'; Illustration: ComponentType<{ size?: number }> }[] = [
  { key: 'slide1', Illustration: IllustrationHome },
  { key: 'slide2', Illustration: IllustrationPlan },
  { key: 'slide3', Illustration: IllustrationRitual },
  { key: 'slide4', Illustration: IllustrationPrivacy },
];

/** As 4 telas de boas-vindas, antes de qualquer cadastro. Desliza ou toca nos pontos. */
export function WelcomePager() {
  const { t } = useTranslation('onboarding');
  const { colors, space } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={{ flex: 1, gap: space.xl }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={{ flex: 1 }}
      >
        {SLIDES.map(({ key, Illustration }) => (
          <View key={key} style={{ width, justifyContent: 'center', alignItems: 'center', gap: space.xl, paddingHorizontal: space.sm }}>
            <Illustration size={Math.min(260, width * 0.75)} />
            <View style={{ gap: space.md, alignItems: 'center', maxWidth: 420 }}>
              <Text variant="title1" align="center">
                {t(`welcome.${key}.title`)}
              </Text>
              <Text variant="body" tone="muted" align="center">
                {t(`welcome.${key}.body`)}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.xs }}>
        {SLIDES.map(({ key }, i) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={t('welcome.progress', { current: i + 1, total: SLIDES.length })}
            accessibilityState={{ selected: i === page }}
            onPress={() => scroll.current?.scrollTo({ x: i * width, animated: true })}
            style={{ width: 28, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <View
              style={{
                width: i === page ? 22 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === page ? colors.accent : colors.textMuted,
                opacity: i === page ? 1 : 0.5,
              }}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
