import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, CodeField, ScreenHeader, Text, useTheme, useToast } from '@/design';
import { RESEND_WAIT_S, sendCode, verifyCode } from '@/features/auth/auth-service';
import { deviceTimeZone } from '@/features/couple/days';
import { AppScreen } from '@/features/shell/AppScreen';
import { haptics } from '@/lib/haptics';

/** Depois de 5 códigos errados, só com um código novo. */
const MAX_FAILURES = 5;

export default function CodeScreen() {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const toast = useToast();
  const params = useLocalSearchParams<{ email: string; sentAt?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const [sentAt, setSentAt] = useState(() => Number(params.sentAt) || Date.now());
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [offline, setOffline] = useState(false);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const wait = Math.max(0, RESEND_WAIT_S - Math.floor((now - sentAt) / 1000));
  const locked = failures >= MAX_FAILURES;

  const verify = async (value: string) => {
    if (locked || verifying) return;
    setVerifying(true);
    setError(null);
    const result = await verifyCode(email, value, sentAt);
    setVerifying(false);
    if (result.ok) {
      // A sessão nova muda as áreas protegidas: o roteador leva para o próximo passo.
      haptics.success();
      return;
    }
    haptics.warning();
    if (result.error === 'invalid_code') setFailures((f) => f + 1);
    setError(t(`errors:auth.${result.error}`));
    setOffline(result.error === 'offline');
    // Sem conexão, o código digitado continua certo: fica para o "Tentar de novo".
    if (result.error !== 'offline') setCode('');
  };

  const resend = async () => {
    setResending(true);
    const result = await sendCode(email, i18n.language, deviceTimeZone());
    setResending(false);
    if (!result.ok) {
      setError(t(`errors:auth.${result.error}`));
      return;
    }
    setSentAt(Date.now());
    setNow(Date.now());
    setFailures(0);
    setError(null);
    toast.show({ message: t('onboarding:code.resent') });
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />}>
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:code.title')}</Text>
          <Text tone="muted">{t('onboarding:code.body', { email })}</Text>
        </View>
        <CodeField
          value={code}
          onChange={(v) => {
            setCode(v);
            if (error && !locked) setError(null);
          }}
          onComplete={verify}
          accessibilityLabel={t('onboarding:code.label')}
          error={Boolean(error)}
          disabled={locked || verifying}
          autoFocus
        />
        {verifying ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
            <ActivityIndicator color={colors.accentInk} />
            <Text tone="muted">{t('onboarding:code.verifying')}</Text>
          </View>
        ) : null}
        {locked ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {t('onboarding:code.tooManyTries')}
          </Text>
        ) : error ? (
          <Text tone="danger" accessibilityLiveRegion="polite" testID="code-error">
            {error}
          </Text>
        ) : null}
        {offline && code.length === 6 ? (
          <Button label={t('common:actions.retry')} onPress={() => verify(code)} loading={verifying} />
        ) : null}
        <View style={{ gap: space.sm }}>
          <Button
            variant="secondary"
            label={wait > 0 ? t('onboarding:code.resendIn', { seconds: wait }) : t('onboarding:code.resend')}
            onPress={resend}
            disabled={wait > 0}
            loading={resending}
          />
          <Button variant="ghost" label={t('onboarding:code.changeEmail')} onPress={() => router.back()} />
        </View>
      </View>
    </AppScreen>
  );
}
