import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { useBackdropTarget } from '../backdrop';
import { useTheme } from '../theme';

export type GlassCardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Espaço interno; padrão 20. */
  padding?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

/** Cartão de vidro: fundo translúcido com desfoque, borda clara de 1 px, reflexo no topo e sombra suave. */
export function GlassCard({ children, style, padding, onPress, accessibilityLabel, accessibilityHint, testID }: GlassCardProps) {
  const { colors, radius, shadow, scheme, space } = useTheme();
  const target = useBackdropTarget();

  const body = (
    <View style={[styles.clip, { borderRadius: radius.card, borderColor: colors.glassBorder }]}>
      <BlurView
        intensity={scheme === 'dark' ? 30 : 40}
        tint={scheme === 'dark' ? 'dark' : 'light'}
        blurMethod="dimezisBlurViewSdk31Plus"
        blurTarget={target ?? undefined}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glass }]} />
      <LinearGradient
        colors={[colors.glassHighlight, 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 0.6 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={{ padding: padding ?? space.xl }}>{children}</View>
    </View>
  );

  const outer = [{ borderRadius: radius.card, boxShadow: shadow.card }, style];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={({ pressed }) => [outer, { opacity: pressed ? 0.85 : 1 }]}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={outer} accessibilityLabel={accessibilityLabel}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    borderWidth: 1,
  },
});
