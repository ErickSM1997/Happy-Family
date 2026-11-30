import { router } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, IllustrationHome, ScreenHeader, Segmented, Skeleton, Text, useTheme } from '@/design';
import { KNOW_FIELDS } from '@/features/know/know-repo';
import { useKnowCards } from '@/features/know/useKnow';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import type { KnowCardRow } from '@/lib/powersync/schema';

function CardFields({ card }: { card: KnowCardRow }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const filled = KNOW_FIELDS.filter((k) => card[k]);
  return (
    <GlassCard>
      <View style={{ gap: space.lg }}>
        {filled.map((key) => (
          <View key={key} style={{ gap: space.xxs }}>
            <Text variant="footnote" tone="muted">
              {t(`know:fields.${key}`)}
            </Text>
            <Text>{card[key]}</Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

const hasAny = (card: KnowCardRow | null): card is KnowCardRow => Boolean(card && KNOW_FIELDS.some((k) => card[k]));

/** "O que saber": o cartão do par (para consultar) e o meu (para preencher). */
export default function Know() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data: me } = useMe();
  const { mine, partner, isLoading } = useKnowCards();
  const [tab, setTab] = useState<'partner' | 'mine'>(me?.partner ? 'partner' : 'mine');
  const partnerName = me?.partner?.name ?? t('common:partnerFallback');
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('know:title')} />;

  return (
    <AppScreen header={header} testID="know-screen">
      <View style={{ gap: space.xl }}>
        <Text tone="muted">{t('know:hint')}</Text>
        {me?.partner ? (
          <Segmented<'partner' | 'mine'>
            options={[
              { value: 'partner', label: t('know:partnerTab', { name: partnerName }) },
              { value: 'mine', label: t('know:mineTab') },
            ]}
            value={tab}
            onChange={setTab}
            accessibilityLabel={t('know:title')}
          />
        ) : null}
        {isLoading ? (
          <Skeleton height={200} />
        ) : tab === 'partner' && me?.partner ? (
          hasAny(partner) ? (
            <CardFields card={partner} />
          ) : (
            <EmptyState
              illustration={<IllustrationHome size={150} />}
              title={t('know:emptyPartner.title', { name: partnerName })}
              message={t('know:emptyPartner.body')}
            />
          )
        ) : (
          <View style={{ gap: space.lg }}>
            {hasAny(mine) ? (
              <CardFields card={mine} />
            ) : (
              <EmptyState illustration={<IllustrationHome size={150} />} title={t('know:emptyMine.title')} message={t('know:emptyMine.body')} />
            )}
            <Button icon={Pencil} label={t('know:edit')} onPress={() => router.push('/know/edit')} testID="know-edit" />
          </View>
        )}
      </View>
    </AppScreen>
  );
}
