import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { durations, useReduceMotion } from '../motion';
import { useTheme } from '../theme';

type Piece = {
  id: number;
  x: number;
  delay: number;
  drift: number;
  turns: number;
  color: string;
  width: number;
  height: number;
};

/** Sorteio determinístico (mulberry32): o mesmo disparo gera sempre o mesmo confete. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Confete discreto nas cores do casal. Muda `burst` (1, 2, 3…) para disparar de novo.
 * Com "reduzir movimento" ligado, não aparece.
 */
export function Confetti({ burst, count = 28 }: { burst: number; count?: number }) {
  const reduceMotion = useReduceMotion();
  const { colors } = useTheme();

  const pieces = useMemo<Piece[]>(() => {
    const palette = [colors.person1, colors.person2, colors.accent];
    const random = seeded(burst * 7919 + count);
    return Array.from({ length: count }, (_, id) => ({
      id,
      x: random(),
      delay: random() * 280,
      drift: (random() - 0.5) * 120,
      turns: (random() - 0.5) * 4,
      color: palette[id % palette.length] ?? colors.accent,
      width: 6 + random() * 4,
      height: 10 + random() * 6,
    }));
  }, [burst, count, colors]);

  if (reduceMotion || burst <= 0) return null;

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      aria-hidden
    >
      {pieces.map((piece) => (
        <ConfettiPiece key={`${burst}-${piece.id}`} piece={piece} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece }: { piece: Piece }) {
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(piece.delay, withTiming(1, { duration: durations.celebrate, easing: Easing.out(Easing.quad) })),
    );
  }, [piece.delay, progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: 1 - t * t,
      transform: [
        { translateX: piece.x * width + piece.drift * t },
        { translateY: -24 + t * height * 0.85 },
        { rotate: `${piece.turns * 360 * t}deg` },
      ],
    };
  });

  return (
    <Animated.View
      testID="confetti-piece"
      style={[
        styles.piece,
        { width: piece.width, height: piece.height, backgroundColor: piece.color, borderRadius: piece.width / 2 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, start: 0 },
});
