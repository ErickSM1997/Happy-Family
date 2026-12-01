import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState, GlassCard, IllustrationHome, ScreenHeader, Text, useTheme } from '@/design';
import type { BalanceEntry, PersonPoints } from '@/features/balance/balance';
import { SplitBar } from '@/features/balance/components/SplitBar';
import { useBalance } from '@/features/balance/useBalance';
import { AppScreen } from '@/features/shell/AppScreen';
import { formatShortDate } from '@/lib/format';

const sum = (p: PersonPoints | undefined) => (p ? p.doing + p.remembering : 0);

/** Detalhe do equilíbrio: as últimas 4 semanas e de onde veio cada ponto desta semana. */
export default function Balance() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const { people, weeks, tasks, events, lists } = useBalance();
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('balance:detail.title')} />;
  if (!people?.partner || weeks.length === 0) {
    return (
      <AppScreen header={header} testID="balance-screen">
        <EmptyState illustration={<IllustrationHome size={150} />} title={t('balance:detail.empty')} />
      </AppScreen>
    );
  }
  const partner = people.partner;
  const partnerName = partner.name ?? t('common:partnerFallback');
  const you = t('balance:you');
  const nameOf = (id: string) => (id === people.me.id ? you : partnerName);
  const titleOf = (entry: BalanceEntry) => {
    if (entry.source.type === 'task') return tasks.find((x) => x.id === entry.source.id)?.title ?? '';
    if (entry.source.type === 'event') return events.find((x) => x.id === entry.source.id)?.title ?? '';
    return t('balance:detail.list', { name: lists.find((x) => x.id === entry.source.id)?.name ?? '' });
  };
  const current = weeks[0]!;
  const entries = [...current.entries].sort((a, b) => b.source.day.localeCompare(a.source.day));

  return (
    <AppScreen header={header} testID="balance-screen">
      <View style={{ gap: space.xl }}>
        <GlassCard>
          <View style={{ gap: space.lg }}>
            <Text variant="headline">{t('balance:detail.weeks')}</Text>
            {weeks.map((week, i) => (
              <SplitBar
                key={week.start}
                label={i === 0 ? t('balance:detail.thisWeek') : t('balance:detail.week', { start: formatShortDate(week.start, i18n.language), end: formatShortDate(week.end, i18n.language) })}
                meName={you}
                partnerName={partnerName}
                mine={sum(week.points[people.me.id])}
                theirs={sum(week.points[partner.id])}
                mySlot={people.me.slot}
                emptyLabel={t('balance:nothing')}
                a11yLabel={t('balance:a11y', {
                  category: i === 0 ? t('balance:detail.thisWeek') : formatShortDate(week.start, i18n.language),
                  me: you,
                  mePct: Math.round((sum(week.points[people.me.id]) / Math.max(1, sum(week.points[people.me.id]) + sum(week.points[partner.id]))) * 100),
                  partner: partnerName,
                  partnerPct: Math.round((sum(week.points[partner.id]) / Math.max(1, sum(week.points[people.me.id]) + sum(week.points[partner.id]))) * 100),
                })}
              />
            ))}
          </View>
        </GlassCard>

        <View style={{ gap: space.md }}>
          <Text variant="headline">{t('balance:detail.thisWeek')}</Text>
          {entries.length === 0 ? (
            <Text tone="muted">{t('balance:detail.empty')}</Text>
          ) : (
            <GlassCard>
              <View style={{ gap: space.md }}>
                {entries.map((entry, i) => (
                  <View key={`${entry.source.type}-${entry.source.id}-${entry.kind}-${entry.person}-${i}`} style={{ flexDirection: 'row', gap: space.md }}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1}>{titleOf(entry)}</Text>
                      <Text variant="footnote" tone="muted">
                        {`${nameOf(entry.person)} · ${formatShortDate(entry.source.day, i18n.language)}`}
                      </Text>
                    </View>
                    <Text variant="footnote" tone="accent">
                      {t(entry.kind === 'doing' ? 'balance:detail.sourceDoing' : 'balance:detail.sourceRemembering', { count: entry.points })}
                    </Text>
                  </View>
                ))}
              </View>
            </GlassCard>
          )}
        </View>

        <View style={{ gap: space.xs }}>
          <Text variant="headline">{t('balance:detail.howTitle')}</Text>
          <Text tone="muted">{t('balance:detail.how')}</Text>
        </View>
      </View>
    </AppScreen>
  );
}
