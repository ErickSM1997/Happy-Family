import { router } from 'expo-router';
import { Scale } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { GlassCard, Text, useTheme } from '@/design';
import type { People } from '@/features/agenda/useAgenda';
import type { TaskRow } from '@/lib/powersync/schema';

import type { PersonPoints } from '../balance';
import { balanceMessage } from '../message';
import { useBalance } from '../useBalance';
import { SplitBar } from './SplitBar';

const CATEGORIES = ['doing', 'remembering'] as const;

type ViewProps = { people: People; points: Record<string, PersonPoints>; openTasks: readonly TaskRow[]; onOpen?: () => void };

/** O cartão em si (sem dados do banco), para testar. Sem par ou com pouca coisa na semana, não aparece. */
export function BalanceCardView({ people, points, openTasks, onOpen }: ViewProps) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const partner = people.partner;
  if (!partner) return null;
  const message = balanceMessage(points, people.me.id, partner.id, openTasks);
  if (message.key === 'hidden') return null;
  const partnerName = partner.name ?? t('common:partnerFallback');
  const you = t('balance:you');
  const mine = points[people.me.id] ?? { doing: 0, remembering: 0 };
  const theirs = points[partner.id] ?? { doing: 0, remembering: 0 };
  const pct = (a: number, b: number) => (a + b ? Math.round((a / (a + b)) * 100) : 0);
  const renderBar = (key: keyof PersonPoints) => (
    <SplitBar
      key={key}
      label={t(`balance:${key}`)}
      meName={you}
      partnerName={partnerName}
      mine={mine[key]}
      theirs={theirs[key]}
      mySlot={people.me.slot}
      emptyLabel={t('balance:nothing')}
      a11yLabel={t('balance:a11y', {
        category: t(`balance:${key}`),
        me: you,
        mePct: pct(mine[key], theirs[key]),
        partner: partnerName,
        partnerPct: 100 - pct(mine[key], theirs[key]),
      })}
    />
  );
  const headline =
    message.key === 'even' ? t('balance:even') : message.heavier === people.me.id ? t('balance:unevenMe') : t('balance:unevenPartner', { name: partnerName });
  const suggestion = message.suggestion
    ? message.lighter === people.me.id
      ? t('balance:suggestMe', { task: message.suggestion.title })
      : t('balance:suggestPartner', { name: partnerName, task: message.suggestion.title })
    : null;

  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityHint={t('balance:open')} testID="balance-card">
      <GlassCard>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Scale size={18} color={colors.accentInk} aria-hidden />
            <Text variant="footnote" tone="accent">
              {t('balance:title')}
            </Text>
          </View>
          <Text variant="headline" testID="balance-headline">
            {headline}
          </Text>
          {CATEGORIES.map(renderBar)}
          {suggestion ? (
            <Text tone="muted" testID="balance-suggestion">
              {suggestion}
            </Text>
          ) : null}
        </View>
      </GlassCard>
    </Pressable>
  );
}

/** No Início: o equilíbrio desta semana; toca para ver as últimas 4. */
export function BalanceCard() {
  const { people, weeks, openTasks } = useBalance();
  const week = weeks[0];
  if (!people || !week) return null;
  return <BalanceCardView people={people} points={week.points} openTasks={openTasks} onOpen={() => router.push('/balance')} />;
}
