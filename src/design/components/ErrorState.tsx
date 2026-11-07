import { RotateCw } from 'lucide-react-native';
import { View } from 'react-native';

import { useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

export type ErrorStateProps = {
  title: string;
  message?: string;
  retryLabel: string;
  onRetry: () => void;
  retrying?: boolean;
};

/** Erro explicado como uma pessoa explicaria, com "Tentar de novo". */
export function ErrorState({ title, message, retryLabel, onRetry, retrying = false }: ErrorStateProps) {
  const { space } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ alignItems: 'center', gap: space.lg, paddingVertical: space.xxxl }}>
      <View style={{ gap: space.sm, alignItems: 'center', maxWidth: 360 }}>
        <Text variant="title3" align="center">
          {title}
        </Text>
        {message ? (
          <Text variant="body" tone="muted" align="center">
            {message}
          </Text>
        ) : null}
      </View>
      <Button label={retryLabel} onPress={onRetry} variant="secondary" icon={RotateCw} loading={retrying} />
    </View>
  );
}
