import { Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useTheme } from '../theme';
import { Avatar, type PersonSlot } from './Avatar';

export type CouplePerson = { name: string | null; photoUrl?: string | null; slot: PersonSlot };

export type CouplePairProps = {
  me: CouplePerson;
  partner: CouplePerson | null;
  size?: number;
  /** No modo solo, o lugar do par vira um convite. */
  onInvitePress?: () => void;
  inviteLabel?: string;
};

/** Os dois lado a lado, levemente sobrepostos. Sem par, o segundo lugar fica tracejado, à espera. */
export function CouplePair({ me, partner, size = 56, onInvitePress, inviteLabel }: CouplePairProps) {
  const { colors } = useTheme();
  const overlap = Math.round(size * 0.22);
  const partnerSlot: PersonSlot = me.slot === 1 ? 2 : 1;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ zIndex: 1 }}>
        <Avatar name={me.name} photoUrl={me.photoUrl} slot={me.slot} size={size} />
      </View>
      <View style={{ marginStart: -overlap }}>
        {partner ? (
          <Avatar name={partner.name} photoUrl={partner.photoUrl} slot={partner.slot} size={size} />
        ) : (
          <Pressable
            onPress={onInvitePress}
            disabled={!onInvitePress}
            accessibilityRole={onInvitePress ? 'button' : undefined}
            accessibilityLabel={inviteLabel}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderStyle: 'dashed',
              borderColor: partnerSlot === 1 ? colors.person1 : colors.person2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.glass,
            }}
          >
            <Plus size={Math.round(size * 0.4)} color={colors.textMuted} strokeWidth={2.2} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
