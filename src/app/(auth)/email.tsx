import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Button, ScreenHeader, Text, TextField, useTheme } from '@/design';
import { isValidEmail, normalizeEmail, sendCode, signInWithApple } from '@/features/auth/auth-service';
import { updateProfile } from '@/features/couple/couple-api';
import { deviceTimeZone } from '@/features/couple/days';
import { AppScreen } from '@/features/shell/AppScreen';
import { supabase } from '@/lib/supabase';

export default function EmailScreen() {
  const { t, i18n } = useTranslation();
  const { colors, radius, scheme, space } = useTheme();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => undefined);
  }, []);

  const submit = async () => {
    if (!isValidEmail(email)) {
      setError(t('errors:email.invalid'));
      return;
    }
    setSending(true);
    setError(null);
    const result = await sendCode(email, i18n.language, deviceTimeZone());
    setSending(false);
    if (!result.ok) {
      setError(t(`errors:auth.${result.error}`));
      return;
    }
    router.push({ pathname: '/code', params: { email: normalizeEmail(email), sentAt: String(Date.now()) } });
  };

  const apple = async () => {
    setError(null);
    const result = await signInWithApple();
    if (!result.ok) {
      if (result.error !== 'cancelled') setError(t(`errors:auth.${result.error}`));
      return;
    }
    // A Apple só informa o nome na primeira vez: já deixa no perfil.
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (userId && result.value.fullName) await updateProfile(userId, { name: result.value.fullName.slice(0, 40) });
  };

  return (
    <AppScreen
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />}
      footer={<Button label={t('onboarding:email.submit')} onPress={submit} loading={sending} testID="email-submit" />}
    >
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:email.title')}</Text>
          <Text tone="muted">{t('onboarding:email.body')}</Text>
        </View>
        <TextField
          testID="email-input"
          label={t('onboarding:email.label')}
          placeholder={t('onboarding:email.placeholder')}
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (error) setError(null);
          }}
          error={error}
          keyboardType="email-address"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={submit}
          autoFocus
        />
        {appleAvailable ? (
          <View style={{ gap: space.md }}>
            <Text variant="subhead" tone="muted" align="center">
              {t('onboarding:email.or')}
            </Text>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={
                scheme === 'dark'
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={radius.pill}
              style={{ height: 54, width: '100%', borderColor: colors.glassBorder }}
              onPress={apple}
            />
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}
