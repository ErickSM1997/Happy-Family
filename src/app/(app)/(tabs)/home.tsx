import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Globe2, UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, CouplePair, GlassCard, IllustrationCelebrate, IllustrationInvite, Text, useTheme } from '@/design';
import { usePeople, useOccurrences, useViewerTz } from '@/features/agenda/useAgenda';
import { BalanceCard } from '@/features/balance/components/BalanceCard';
import { dayNumberTogether } from '@/features/couple/days';
import { usePhotoUrl } from '@/features/couple/photo';
import { DistanceCard } from '@/features/distance/DistanceCard';
import { PushPrompt } from '@/features/home/components/PushPrompt';
import { Shortcuts } from '@/features/home/components/Shortcuts';
import { TodayCard } from '@/features/home/components/TodayCard';
import { milestoneOn } from '@/features/home/milestones';
import { useToday } from '@/features/home/useToday';
import { LastNoteCard } from '@/features/notes/LastNoteCard';
import { QuestionCard } from '@/features/questions/components/QuestionCard';
import { useDailyQuestion } from '@/features/questions/useDailyQuestion';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { TAB_BAR_SPACE } from '@/features/shell/modules';
import { useMe } from '@/features/shell/useMe';
import { useTasks } from '@/features/tasks/useTasks';
import { addDays } from '@/lib/dates/civil';
import { formatLongDate } from '@/lib/format';

export default function Home() {
  const { data, bootstrap } = useMe();
  if (!data?.couple) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} retrying={bootstrap.isFetching} />;
  return <HomeContent />;
}

function HomeContent() {
  const { t, i18n } = useTranslation();
  const { colors, space, type } = useTheme();
  const { data } = useMe();
  const couple = data?.couple;
  const partner = data?.partner ?? null;
  const profile = data?.profile;
  const today = useToday(couple?.timezone ?? 'America/Sao_Paulo');
  const myPhoto = usePhotoUrl(profile?.photoPath);
  const partnerPhoto = usePhotoUrl(partner?.photoPath);
  const people = usePeople();
  const viewerTz = useViewerTz();
  const localToday = useToday(viewerTz);
  const distanceOn = Boolean(couple?.distanceMode && partner);
  const { occurrences } = useOccurrences(localToday, addDays(localToday, distanceOn ? 365 : 0));
  const tasks = useTasks();
  const question = useDailyQuestion();
  if (!couple || !profile || !people) return null;
  const milestone = partner ? milestoneOn(couple.startedOn, today) : null;
  const differentZones = Boolean(partner && partner.timezone !== profile.timezone);

  const days = dayNumberTogether(couple.startedOn, today);
  const myName = profile.name ?? t('common:you');
  const partnerName = partner?.name ?? t('common:partnerFallback');
  const daysText = t('common:daysTogether', { count: days });

  return (
    <AppScreen partnerLight={Boolean(partner)} mySlot={couple.mySlot} bottomInset={TAB_BAR_SPACE} testID="home">
      <View style={{ gap: space.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg }}>
          <Text variant="title2" style={{ flex: 1 }} testID="home-greeting">
            {t('home:greeting', { name: myName })}
          </Text>
          <View
            accessible
            accessibilityLabel={partner ? t('home:couple.a11y', { me: myName, partner: partnerName, days: daysText }) : myName}
          >
            <CouplePair
              me={{ name: myName, photoUrl: myPhoto, slot: couple.mySlot }}
              partner={partner ? { name: partner.name, photoUrl: partnerPhoto, slot: partner.slot } : null}
              size={44}
            />
          </View>
        </View>

        <GlassCard testID="days-card">
          <View style={{ gap: space.sm }}>
            {days > 0 ? (
              <>
                <Text
                  testID="days-number"
                  style={[type.hero, { color: colors.text }]}
                  accessibilityLabel={daysText}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {new Intl.NumberFormat(i18n.language).format(days)}
                </Text>
                <LinearGradient
                  colors={[colors.person1, colors.person2]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{ height: 4, width: 72, borderRadius: 2 }}
                />
                <Text variant="title3" aria-hidden>
                  {t('common:daysLabel', { count: days })}
                </Text>
                <Text variant="subhead" tone="muted">
                  {days === 1 ? t('home:firstDay') : t('home:since', { date: formatLongDate(couple.startedOn, i18n.language) })}
                </Text>
              </>
            ) : (
              <Text variant="title3">{t('home:notStarted', { date: formatLongDate(couple.startedOn, i18n.language) })}</Text>
            )}
          </View>
        </GlassCard>

        <BalanceCard />

        <QuestionCard q={question} />

        <LastNoteCard />

        <Shortcuts />

        {milestone ? (
          <GlassCard testID="milestone-card">
            <View style={{ alignItems: 'center', gap: space.md }}>
              <IllustrationCelebrate size={140} />
              <Text variant="title2" align="center">
                {milestone.kind === 'days'
                  ? t('home:milestone.days', { count: milestone.value })
                  : t('home:milestone.years', { count: milestone.value })}
              </Text>
              <Text tone="muted" align="center">
                {t('home:milestone.body')}
              </Text>
            </View>
          </GlassCard>
        ) : null}

        {distanceOn && partner ? (
          <DistanceCard
            me={{ name: myName, timezone: profile.timezone, awakeFrom: profile.awakeFrom, awakeUntil: profile.awakeUntil }}
            partner={{ name: partnerName, timezone: partner.timezone, awakeFrom: partner.awakeFrom, awakeUntil: partner.awakeUntil }}
            mySlot={couple.mySlot}
            occurrences={occurrences}
          />
        ) : differentZones ? (
          <GlassCard testID="distance-suggest">
            <View style={{ gap: space.sm }}>
              <Text variant="headline">{t('home:distance.suggestTitle')}</Text>
              <Text tone="muted">{t('home:distance.suggestBody')}</Text>
              <Button variant="secondary" icon={Globe2} label={t('home:distance.suggestAction')} onPress={() => router.push('/settings/distance')} />
            </View>
          </GlassCard>
        ) : null}

        {partner ? <PushPrompt /> : null}

        <TodayCard
          people={people}
          today={localToday}
          occurrences={occurrences}
          tasks={tasks.data}
          viewerTz={viewerTz}
          coupleId={couple.id}
        />

        {!partner ? (
          <GlassCard testID="solo-card">
            <View style={{ alignItems: 'center', gap: space.lg }}>
              <IllustrationInvite size={150} />
              <View style={{ gap: space.sm, alignItems: 'center' }}>
                <Text variant="title3" align="center">
                  {t('home:solo.title')}
                </Text>
                <Text tone="muted" align="center">
                  {t('home:solo.body')}
                </Text>
              </View>
              <Button label={t('home:solo.cta')} icon={UserPlus} onPress={() => router.push('/invite')} testID="home-invite" />
            </View>
          </GlassCard>
        ) : null}
      </View>
    </AppScreen>
  );
}
