import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

export type EmptyStateProps = {
  title: string;
  message?: string;
  illustration?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

/** Tela vazia: ilustração, uma frase calorosa e a ação principal. */
export function EmptyState({ title, message, illustration, actionLabel, onAction }: EmptyStateProps) {
  const { space } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: space.xl, paddingVertical: space.xxxl }}>
      {illustration}
      <View style={{ gap: space.sm, alignItems: 'center', maxWidth: 360 }}>
        <Text variant="title2" align="center">
          {title}
        </Text>
        {message ? (
          <Text variant="body" tone="muted" align="center">
            {message}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}
