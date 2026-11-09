import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Checkbox, GlassCard, ScreenHeader, Text, useTheme, useToast } from '@/design';
import { TimeField } from '@/features/agenda/components/TimeField';
import { isValidTime } from '@/features/agenda/events-repo';
import { bootstrapKey } from '@/features/couple/bootstrap';
import { updateCouple, updateProfile } from '@/features/couple/couple-api';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

export default function DistanceSettings() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data } = useMe();
  const [on, setOn] = useState(Boolean(data?.couple?.distanceMode));
  const [from, setFrom] = useState(data?.profile.awakeFrom ?? '08:00');
  const [until, setUntil] = useState(data?.profile.awakeUntil ?? '23:00');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!data?.couple) return null;
  const coupleId = data.couple.id;
  const userId = data.userId;
  const invalidFrom = !isValidTime(from);
  const invalidUntil = !isValidTime(until);

  const save = async () => {
    if (invalidFrom || invalidUntil) return;
    setSaving(true);
    setError(null);
    const [a, b] = await Promise.all([
      updateCouple(coupleId, { distanceMode: on }),
      updateProfile(userId, { awakeFrom: from, awakeUntil: until }),
    ]);
    setSaving(false);
    if (!a.ok || !b.ok) {
      setError(t('profile:distance.error'));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: bootstrapKey(userId) });
    toast.show({ message: t('profile:distance.saved') });
    router.back();
  };

  return (
    <AppScreen
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('profile:distance.title')} />}
      footer={<Button label={t('profile:distance.save')} onPress={save} loading={saving} testID="distance-save" />}
      testID="distance-settings"
    >
      <View style={{ gap: space.xl }}>
        <Text tone="muted">{t('profile:distance.body')}</Text>
        <Checkbox checked={on} onChange={setOn} label={t('profile:distance.toggle')} testID="distance-toggle" />
        <GlassCard>
          <View style={{ gap: space.md }}>
            <Text variant="headline">{t('profile:distance.awakeTitle')}</Text>
            <Text variant="footnote" tone="muted">
              {t('profile:distance.awakeBody')}
            </Text>
            <TimeField
              label={t('profile:distance.from')}
              value={from}
              onChange={setFrom}
              placeholder="07:30"
              error={invalidFrom ? t('profile:distance.timeInvalid') : null}
              testID="distance-from"
            />
            <TimeField
              label={t('profile:distance.until')}
              value={until}
              onChange={setUntil}
              placeholder="23:00"
              error={invalidUntil ? t('profile:distance.timeInvalid') : null}
              testID="distance-until"
            />
          </View>
        </GlassCard>
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    </AppScreen>
  );
}
