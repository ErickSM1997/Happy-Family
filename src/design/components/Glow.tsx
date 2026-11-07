import { useEffect, useId } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { durations, useReduceMotion } from '../motion';
import { useTheme } from '../theme';
import { parseColor } from '../contrast';

export type GlowProps = {
  /** A segunda luz (a do par) acesa. No modo solo fica apagada; acende quando o par entra. */
  partnerLight?: boolean;
  /** Qual das duas cores é a minha (1 ou 2). A minha luz fica no alto. */
  mySlot?: 1 | 2;
};

function Light({ color, cx, cy, id }: { color: string; cx: string; cy: string; id: string }) {
  const [r, g, b, a] = parseColor(color);
  const rgb = `rgb(${r}, ${g}, ${b})`;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id={id} cx={cx} cy={cy} r="70%" fx={cx} fy={cy} gradientUnits="objectBoundingBox">
          <Stop offset="0" stopColor={rgb} stopOpacity={a} />
          <Stop offset="0.55" stopColor={rgb} stopOpacity={a * 0.35} />
          <Stop offset="1" stopColor={rgb} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Os dois brilhos quentes do fundo: a luz de cada pessoa do casal. */
export function Glow({ partnerLight = true, mySlot = 1 }: GlowProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const partnerOpacity = useSharedValue(partnerLight ? 1 : 0);

  useEffect(() => {
    const to = partnerLight ? 1 : 0;
    partnerOpacity.set(reduceMotion ? to : withTiming(to, { duration: durations.celebrate }));
  }, [partnerLight, reduceMotion, partnerOpacity]);

  const partnerStyle = useAnimatedStyle(() => ({ opacity: partnerOpacity.get() }));
  const mine = mySlot === 1 ? colors.bgGlowA : colors.bgGlowB;
  const theirs = mySlot === 1 ? colors.bgGlowB : colors.bgGlowA;

  return (
    <>
      <Light id={`glow-mine-${uid}`} color={mine} cx="8%" cy="2%" />
      <Animated.View style={[StyleSheet.absoluteFill, partnerStyle]} pointerEvents="none">
        <Light id={`glow-partner-${uid}`} color={theirs} cx="96%" cy="88%" />
      </Animated.View>
    </>
  );
}
