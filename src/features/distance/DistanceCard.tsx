import { router } from 'expo-router';
import { PlaneLanding } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, GlassCard, Text, useTheme } from '@/design';
import type { Occurrence } from '@/features/agenda/occurrences';
import { minutesToTime, zonedParts } from '@/lib/dates/zone';

import { countdown, nextReunion, overlapToday, type Person } from './model';

type Props = {
  me: Person & { name: string };
  partner: Person & { name: string };
  mySlot: 1 | 2;
  occurrences: Occurrence[];
};

/** Relógio que anda a cada minuto. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Modo à distância no Início: os dois relógios, a melhor hora para se falarem e o próximo reencontro. */
export function DistanceCard({ me, partner, mySlot, occurrences }: Props) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const now = useMinuteClock();
  const mine = minutesToTime(zonedParts(now, me.timezone).minutes);
  const theirs = minutesToTime(zonedParts(now, partner.timezone).minutes);
  const window = useMemo(() => overlapToday(me, partner, now), [me, partner, now]);
  const reunion = useMemo(() => nextReunion(occurrences, now, me.timezone), [occurrences, now, me.timezone]);

  let reunionText: string | null = null;
  if (reunion) {
    const target = reunion.startInstant ?? Date.parse(`${reunion.startDate}T00:00:00Z`);
    const left = countdown(now, target);
    reunionText =
      left.days > 0
        ? t('home:distance.countdownDays', { count: left.days })
        : left.hours > 0
          ? t('home:distance.countdownHours', { count: left.hours })
          : t('home:distance.countdownNow');
  }

  const clock = (label: string, time: string, color: string) => (
    <View style={{ flex: 1, gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        <Text variant="footnote" tone="muted" numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text variant="title1">{time}</Text>
    </View>
  );
  const myColor = mySlot === 1 ? colors.person1 : colors.person2;
  const partnerColor = mySlot === 1 ? colors.person2 : colors.person1;

  return (
    <GlassCard testID="distance-card">
      <View style={{ gap: space.lg }}>
        <Text variant="headline">{t('home:distance.title')}</Text>
        <View
          accessible
          accessibilityLabel={t('home:distance.clocksA11y', { mine, theirs, name: partner.name })}
          style={{ flexDirection: 'row', gap: space.lg }}
        >
          {clock(t('home:distance.you'), mine, myColor)}
          {clock(partner.name, theirs, partnerColor)}
        </View>
        <Text tone="muted">
          {window
            ? t('home:distance.best', {
                start: minutesToTime(zonedParts(window.startMs, me.timezone).minutes),
                end: minutesToTime(zonedParts(window.endMs, me.timezone).minutes),
              })
            : t('home:distance.none')}
        </Text>
        {reunionText ? (
          <Text variant="title3" testID="distance-countdown">
            {reunionText}
          </Text>
        ) : (
          <View style={{ gap: space.sm }}>
            <Text tone="muted">{t('home:distance.noReunion')}</Text>
            <Button
              variant="secondary"
              icon={PlaneLanding}
              label={t('home:distance.planReunion')}
              onPress={() => router.push({ pathname: '/event/edit', params: { kind: 'reunion' } })}
            />
          </View>
        )}
      </View>
    </GlassCard>
  );
}
