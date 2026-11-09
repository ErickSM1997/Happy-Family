import type { LucideIcon } from 'lucide-react-native';
import { type ReactNode, useRef } from 'react';
import { View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods, SwipeDirection } from 'react-native-gesture-handler/ReanimatedSwipeable';

import { useTheme } from '../theme';
import { Text } from './Text';

export type SwipeAction = { label: string; icon: LucideIcon; tone: 'accent' | 'danger'; onTrigger: () => void };

type Props = {
  children: ReactNode;
  /** Deslizar para a direita (ex.: concluir). */
  start?: SwipeAction;
  /** Deslizar para a esquerda (ex.: excluir). */
  end?: SwipeAction;
};

/**
 * Linha que se desliza para os lados. O gesto é atalho: a mesma ação precisa existir num botão ou
 * numa ação de acessibilidade da própria linha.
 */
export function SwipeRow({ children, start, end }: Props) {
  const { colors, radius, space } = useTheme();
  const ref = useRef<SwipeableMethods>(null);

  const panel = (action: SwipeAction, side: 'start' | 'end') => {
    const Icon = action.icon;
    const fg = action.tone === 'accent' ? colors.onAccent : colors.bg;
    return function SwipePanel() {
      return (
      <View
        aria-hidden
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: side === 'start' ? 'flex-start' : 'flex-end',
          gap: space.sm,
          paddingHorizontal: space.xl,
          borderRadius: radius.row,
          backgroundColor: action.tone === 'accent' ? colors.accent : colors.danger,
        }}
      >
        <Icon size={20} color={fg} />
        <Text variant="headline" style={{ color: fg }}>
          {action.label}
        </Text>
      </View>
      );
    };
  };

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={1.4}
      leftThreshold={80}
      rightThreshold={80}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={start ? panel(start, 'start') : undefined}
      renderRightActions={end ? panel(end, 'end') : undefined}
      onSwipeableOpen={(direction) => {
        ref.current?.close();
        (direction === SwipeDirection.LEFT ? start : end)?.onTrigger();
      }}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
