import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Checkbox, Text, useTheme } from '@/design';
import { acceptConsent } from '@/features/couple/couple-api';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';
import { config } from '@/lib/config';
import { haptics } from '@/lib/haptics';

export default function ConsentScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data, bootstrap, refresh } = useMe();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [adult, setAdult] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;

  const toggle = (set: (v: boolean) => void) => (v: boolean) => {
    haptics.selection();
    set(v);
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    const result = await acceptConsent(data.consent.termsVersion, data.consent.privacyVersion);
    if (!result.ok) {
      setSaving(false);
      setError(t(result.error === 'offline' ? 'errors:offline.body' : 'errors:generic.body'));
      return;
    }
    await refresh();
    setSaving(false);
    router.replace('/');
  };

  return (
    <AppScreen
      footer={
        <Button
          label={t('onboarding:consent.submit')}
          onPress={submit}
          disabled={!(terms && privacy && adult)}
          loading={saving}
          testID="consent-submit"
        />
      }
    >
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:consent.title')}</Text>
          <Text tone="muted">{t('onboarding:consent.body')}</Text>
        </View>
        <View style={{ gap: space.lg }}>
          <View>
            <Checkbox checked={terms} onChange={toggle(setTerms)} label={t('onboarding:consent.terms')} testID="consent-terms" />
            <View style={{ alignItems: 'flex-start', marginStart: 28 }}>
              <Button variant="ghost" label={t('onboarding:consent.readTerms')} onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
            </View>
          </View>
          <View>
            <Checkbox
              checked={privacy}
              onChange={toggle(setPrivacy)}
              label={t('onboarding:consent.privacy')}
              testID="consent-privacy"
            />
            <View style={{ alignItems: 'flex-start', marginStart: 28 }}>
              <Button
                variant="ghost"
                label={t('onboarding:consent.readPrivacy')}
                onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)}
              />
            </View>
          </View>
          <Checkbox checked={adult} onChange={toggle(setAdult)} label={t('onboarding:consent.age')} testID="consent-age" />
        </View>
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    </AppScreen>
  );
}
