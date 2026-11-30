import { Flame } from 'lucide-react-native';
import { useEffect } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { useReduceMotion, useTheme } from '@/design';

/** Chama da sequência: acesa e pulsando de leve quando há dias seguidos (parada com "reduzir movimento"). */
export function StreakFlame({ active, size = 22 }: { active: boolean; size?: number }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (!active || reduceMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 700, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
  }, [active, reduceMotion, scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style} aria-hidden>
      <Flame size={size} color={active ? colors.accentInk : colors.textMuted} fill={active ? colors.accentInk : 'transparent'} />
    </Animated.View>
  );
}
