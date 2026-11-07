import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '../theme';
import { IconButton } from './IconButton';
import { Text } from './Text';

export type ScreenHeaderProps = {
  /** Sem `onBack`, não mostra o botão de voltar. */
  onBack?: () => void;
  backLabel?: string;
  title?: string;
  /** Ações à direita. */
  trailing?: ReactNode;
};

export function ScreenHeader({ onBack, backLabel, title, trailing }: ScreenHeaderProps) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingTop: space.xs }}>
      {onBack ? (
        <IconButton icon={ChevronLeft} accessibilityLabel={backLabel ?? ''} onPress={onBack} variant="plain" directional />
      ) : null}
      <View style={{ flex: 1 }}>
        {title ? (
          <Text variant="headline" numberOfLines={1}>
            {title}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}
