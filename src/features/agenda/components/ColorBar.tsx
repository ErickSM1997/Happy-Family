import { LinearGradient } from 'expo-linear-gradient';
import { View } from 'react-native';

import { useTheme } from '@/design';

/** Faixa de cor de um compromisso: a cor da categoria ou de quem é; "nosso" é o degradê dos dois. */
export function ColorBar({ color, height = '100%', width = 4 }: { color: string | 'both'; height?: number | '100%'; width?: number }) {
  const { colors } = useTheme();
  if (color === 'both') {
    return (
      <LinearGradient
        colors={[colors.person1, colors.person2]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ width, height, borderRadius: width / 2 }}
      />
    );
  }
  return <View style={{ width, height, borderRadius: width / 2, backgroundColor: color }} />;
}

/** Ponto colorido (grade do mês). */
export function ColorDot({ color, size = 6 }: { color: string | 'both'; size?: number }) {
  const { colors } = useTheme();
  if (color === 'both') {
    return (
      <LinearGradient
        colors={[colors.person1, colors.person2]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}
