import { CloudOff } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { useTheme } from '../theme';
import { Text } from './Text';

/** Faixa discreta de "sem internet": tudo continua salvo e sincroniza quando a conexão voltar. */
export function OfflineBanner({ visible, message }: { visible: boolean; message: string }) {
  const { colors, radius, space } = useTheme();
  if (!visible) return null;
  return (
    <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={{ alignItems: 'center', paddingTop: space.sm }}>
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={message}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          maxWidth: '92%',
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          borderRadius: radius.pill,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.surfaceBorder,
        }}
      >
        <CloudOff size={16} color={colors.textMuted} strokeWidth={2.2} />
        <Text variant="footnote" tone="muted" style={{ flexShrink: 1 }}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}
