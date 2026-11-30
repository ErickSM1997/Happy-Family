import { router } from 'expo-router';
import { Cake, Heart, type LucideIcon, Plane, PlaneLanding, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text, useTheme } from '@/design';

import { isDerived } from '../derived-dates';
import { occurrenceTime, occurrenceTitle, ownerLabel } from '../labels';
import type { Occurrence } from '../occurrences';
import type { People } from '../useAgenda';
import { ColorBar } from './ColorBar';

const KIND_ICON: Record<string, LucideIcon | undefined> = {
  birthday: Cake,
  anniversary: Heart,
  trip: Plane,
  reunion: PlaneLanding,
  plan: Sparkles,
};

type Props = { occurrence: Occurrence; people: People; color: string | 'both'; viewerTz: string };

/** Um compromisso na lista do dia, da semana ou dos próximos dias. */
export function AgendaRow({ occurrence, people, color, viewerTz }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radius, space } = useTheme();
  const title = occurrenceTitle(t, occurrence, people);
  const time = occurrenceTime(t, occurrence, people, viewerTz, i18n.language);
  const derived = isDerived(occurrence.eventId);
  const owner = derived ? null : ownerLabel(t, occurrence.event.owner_id, people);
  const Icon = KIND_ICON[occurrence.event.kind ?? ''];
  const meta = owner ? `${time} · ${owner}` : time;

  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: space.md, padding: space.md }}>
      <ColorBar color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="subhead" tone="muted" numberOfLines={2}>
          {meta}
        </Text>
      </View>
      {Icon ? (
        <View style={{ justifyContent: 'center' }} aria-hidden>
          <Icon size={20} color={colors.textMuted} />
        </View>
      ) : null}
    </View>
  );

  const style = {
    borderRadius: radius.row,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  } as const;

  if (derived) {
    return (
      <View style={style} accessible accessibilityLabel={`${title}, ${meta}`} testID={`agenda-row-${occurrence.eventId}`}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={`agenda-row-${occurrence.eventId}`}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${meta}`}
      onPress={() => router.push({ pathname: '/event/[id]', params: { id: occurrence.eventId, date: occurrence.occurrenceDate } })}
      style={({ pressed }) => [style, pressed ? { backgroundColor: colors.glassHighlight } : null]}
    >
      {body}
    </Pressable>
  );
}
