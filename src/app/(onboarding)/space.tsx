import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, DateOfStartPicker, Text, useTheme } from '@/design';
import { createSpace } from '@/features/couple/couple-api';
import { deviceTimeZone, localDateIn } from '@/features/couple/days';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { formatLongDate } from '@/lib/format';

export default function SpaceScreen() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const { refresh } = useMe();
  const timezone = deviceTimeZone();
  const today = localDateIn(timezone);
  const [date, setDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!date) return;
    setSaving(true);
    setError(null);
    const result = await createSpace(date, timezone);
    if (!result.ok) {
      setSaving(false);
      setError(
        t(
          result.error === 'offline'
            ? 'errors:offline.body'
            : result.error === 'invalid_date'
              ? 'errors:space.invalid_date'
              : 'errors:space.unknown',
        ),
      );
      return;
    }
    await refresh();
    setSaving(false);
    router.replace('/invite');
  };

  return (
    <AppScreen
      footer={
        <>
          {date ? (
            <Text variant="headline" align="center" accessibilityLiveRegion="polite">
              {t('onboarding:space.selected', { date: formatLongDate(date, i18n.language) })}
            </Text>
          ) : null}
          <Button label={t('onboarding:space.submit')} onPress={submit} disabled={!date} loading={saving} testID="space-submit" />
        </>
      }
    >
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:space.title')}</Text>
          <Text tone="muted">{t('onboarding:space.body')}</Text>
        </View>
        <DateOfStartPicker
          value={date}
          onChange={setDate}
          today={today}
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
