import { Heart, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Button, GlassCard, useReduceMotion, useTheme } from '@/design';
import type { IdeaCardRow } from '@/lib/powersync/schema';

import { IdeaCardBody } from './IdeaCard';

/** Quanto arrastar (fração da largura da tela) para contar como curtir ou dispensar. */
const THRESHOLD = 0.28;

/**
 * Cartões de ideias, um por vez: arrastar para a direita curte, para a esquerda dispensa. Os botões
 * e as ações do leitor de tela fazem o mesmo.
 */
export function SwipeDeck({ cards, onSwipe }: { cards: IdeaCardRow[]; onSwipe: (card: IdeaCardRow, liked: boolean) => void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const x = useSharedValue(0);
  const card = cards[0];

  const finish = (liked: boolean) => {
    if (!card) return;
    onSwipe(card, liked);
    x.value = 0;
  };

  const fling = (liked: boolean) => {
    if (reduceMotion) {
      finish(liked);
      return;
    }
    x.value = withTiming(liked ? width : -width, { duration: 220 }, (done) => {
      if (done) runOnJS(finish)(liked);
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((event) => {
      x.value = event.translationX;
    })
    .onEnd((event) => {
      if (Math.abs(event.translationX) > width * THRESHOLD) {
        const liked = event.translationX > 0;
        x.value = withTiming(liked ? width : -width, { duration: 180 }, (done) => {
          if (done) runOnJS(finish)(liked);
        });
      } else {
        x.value = withSpring(0);
      }
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${(x.value / width) * 12}deg` }],
  }));

  if (!card) return null;
  return (
    <View style={{ gap: space.lg }}>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={style}
          accessible
          accessibilityActions={[
            { name: 'like', label: t('ideas:swipe.like') },
            { name: 'pass', label: t('ideas:swipe.pass') },
          ]}
          onAccessibilityAction={(event) => finish(event.nativeEvent.actionName === 'like')}
          testID="idea-deck-card"
        >
          <GlassCard>
            <IdeaCardBody card={card} />
          </GlassCard>
        </Animated.View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" icon={X} label={t('ideas:swipe.pass')} onPress={() => fling(false)} testID="idea-pass" />
        </View>
        <View style={{ flex: 1 }}>
          <Button icon={Heart} label={t('ideas:swipe.like')} onPress={() => fling(true)} testID="idea-like" />
        </View>
      </View>
    </View>
  );
}
