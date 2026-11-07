import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '../theme';
import { fontFamilies } from '../tokens';
import { Text } from './Text';

export type PersonSlot = 1 | 2;

export type AvatarProps = {
  name: string | null | undefined;
  photoUrl?: string | null;
  slot: PersonSlot;
  size?: number;
  /** Anel na cor da pessoa. */
  ring?: boolean;
};

/** Foto da pessoa ou a inicial do nome sobre a cor dela. Decorativo: o nome vem ao lado. */
export function Avatar({ name, photoUrl, slot, size = 48, ring = true }: AvatarProps) {
  const { colors } = useTheme();
  const fill = slot === 1 ? colors.person1 : colors.person2;
  const ink = slot === 1 ? colors.person1Ink : colors.person2Ink;
  const initial = (name?.trim()[0] ?? '').toLocaleUpperCase();
  const ringWidth = ring ? Math.max(2, Math.round(size / 24)) : 0;
  const inner = size - ringWidth * 2 - (ring ? 2 : 0);

  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: ringWidth,
        borderColor: ring ? fill : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {photoUrl ? (
        <Image
          source={{ uri: photoUrl }}
          style={{ width: inner, height: inner, borderRadius: inner / 2 }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <View
          style={{
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            backgroundColor: colors.glass,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <View style={{ position: 'absolute', inset: 0, backgroundColor: fill, opacity: 0.22 }} />
          <Text
            style={{
              fontFamily: fontFamilies.serif,
              fontSize: Math.round(inner * 0.44),
              lineHeight: Math.round(inner * 0.56),
              color: ink,
            }}
            allowFontScaling={false}
          >
            {initial}
          </Text>
        </View>
      )}
    </View>
  );
}
