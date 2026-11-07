import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, Text, TextField, useTheme } from '@/design';
import { acceptInvite } from '@/features/couple/couple-api';
import { formatInviteCode, normalizeInviteCode } from '@/features/couple/invite-code';
import { usePendingInvite } from '@/features/onboarding/pending-invite';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { haptics } from '@/lib/haptics';

export default function JoinScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { refresh } = useMe();
  const { pendingInvite, clear } = usePendingInvite();
  const fromLink = pendingInvite?.code ?? null;
  const [code, setCode] = useState(fromLink ? formatInviteCode(fromLink) : '');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const submit = async () => {
    if (normalizeInviteCode(code).length < 6) {
      setError(t('errors:invite.invite_not_found'));
      return;
    }
    setJoining(true);
    setError(null);
    const result = await acceptInvite(code);
    if (!result.ok) {
      setJoining(false);
      haptics.warning();
      setError(t(`errors:invite.${result.error}`));
      if (result.error === 'already_paired') await clear();
      return;
    }
    await clear();
    await refresh();
    setJoining(false);
    router.replace({ pathname: '/connected', params: { name: result.value.partnerName ?? '' } });
  };

  const noCode = async () => {
    await clear();
    router.replace('/');
  };

  return (
    <AppScreen
      header={router.canGoBack() ? <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} /> : undefined}
      footer={
        <>
          <Button label={t('onboarding:join.submit')} onPress={submit} loading={joining} testID="join-submit" />
          <Button variant="ghost" label={t('onboarding:join.noCode')} onPress={noCode} />
        </>
      }
    >
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:join.title')}</Text>
          <Text tone="muted">{t('onboarding:join.body')}</Text>
        </View>
        {fromLink ? (
          <Text variant="callout" tone="accent">
            {t('onboarding:join.fromLink', { code: formatInviteCode(fromLink) })}
          </Text>
        ) : null}
        <TextField
          testID="join-input"
          label={t('onboarding:join.label')}
          placeholder={t('onboarding:join.placeholder')}
          value={code}
          onChangeText={(v) => {
            setCode(v);
            if (error) setError(null);
          }}
          error={error}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      </View>
    </AppScreen>
  );
}
