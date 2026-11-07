import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, DateOfStartPicker, ScreenHeader, Text, useTheme, useToast } from '@/design';
import { updateCouple } from '@/features/couple/couple-api';
import { localDateIn } from '@/features/couple/days';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';

export default function StartDateScreen() {
  const { data, bootstrap } = useMe();
  if (!data?.couple) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;
  return <StartDateForm initial={data.couple.startedOn} />;
}

function StartDateForm({ initial }: { initial: string }) {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const { data, refresh } = useMe();
  const couple = data?.couple;
  const [date, setDate] = useState<string | null>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!couple) return null;

  const save = async () => {
    if (!date) return;
    setSaving(true);
    setError(null);
    const result = await updateCouple(couple.id, { startedOn: date });
    setSaving(false);
    if (!result.ok) {
      setError(t(result.error === 'offline' ? 'errors:offline.body' : result.error === 'invalid_date' ? 'errors:space.invalid_date' : 'errors:generic.body'));
      return;
    }
    await refresh();
    toast.show({ message: t('profile:couple.startDateSaved') });
    router.back();
  };

  return (
    <AppScreen
      partnerLight={Boolean(data?.partner)}
      mySlot={couple.mySlot}
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('profile:couple.startDate')} />}
      footer={<Button label={t('common:actions.save')} onPress={save} disabled={!date || date === initial} loading={saving} />}
    >
      <View style={{ gap: space.xl }}>
        <Text variant="title2">{t('profile:couple.startDateTitle')}</Text>
        <DateOfStartPicker
          value={date}
          onChange={setDate}
          today={localDateIn(couple.timezone)}
          locale={i18n.language}
          labels={{
            chooseYear: t('onboarding:space.chooseYear'),
            chooseMonth: t('onboarding:space.chooseMonth'),
            chooseDay: t('onboarding:space.chooseDay'),
            year: t('onboarding:space.year'),
            month: t('onboarding:space.month'),
            day: t('onboarding:space.day'),
            decade: (start) => t('onboarding:space.decade', { start }),
          }}
        />
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    </AppScreen>
  );
}
