import { View } from 'react-native';

import { Text, useTheme } from '@/design';

/** Uma resposta, com a cor de quem escreveu. */
export function AnswerBubble({ who, text, slot, testID }: { who: string; text: string; slot: 1 | 2; testID?: string }) {
  const { colors, radius, space } = useTheme();
  const color = slot === 1 ? colors.person1 : colors.person2;
  return (
    <View
      testID={testID}
      style={{
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.surfaceBorder,
        backgroundColor: colors.surface,
        padding: space.lg,
        gap: space.xs,
        borderStartWidth: 4,
        borderStartColor: color,
      }}
    >
      <Text variant="footnote" tone="muted">
        {who}
      </Text>
      <Text>{text}</Text>
    </View>
  );
}
