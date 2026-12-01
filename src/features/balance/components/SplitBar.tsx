import { View } from 'react-native';

import { Text, useTheme } from '@/design';

type Props = { label: string; meName: string; partnerName: string; mine: number; theirs: number; mySlot: 1 | 2; a11yLabel: string; emptyLabel: string };

/** Uma barra dividida entre os dois, com a cor de cada um e a porcentagem. */
export function SplitBar({ label, meName, partnerName, mine, theirs, mySlot, a11yLabel, emptyLabel }: Props) {
  const { colors, space, radius } = useTheme();
  const total = mine + theirs;
  const minePct = total ? Math.round((mine / total) * 100) : 0;
  const myColor = mySlot === 1 ? colors.person1 : colors.person2;
  const theirColor = mySlot === 1 ? colors.person2 : colors.person1;
  return (
    <View style={{ gap: space.xs }} accessible accessibilityLabel={total ? a11yLabel : `${label}: ${emptyLabel}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="subhead">{label}</Text>
        <Text variant="footnote" tone="muted">
          {total ? `${meName} ${minePct}% · ${partnerName} ${100 - minePct}%` : '—'}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', height: 10, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.separator }}>
        {total ? (
          <>
            <View style={{ flex: mine, backgroundColor: myColor }} />
            <View style={{ flex: theirs, backgroundColor: theirColor }} />
          </>
        ) : null}
      </View>
    </View>
  );
}
