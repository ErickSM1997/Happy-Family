import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { Button, CodeField, GlassCard, ListRow, ScreenHeader, Text, TextField, useTheme, useToast } from '@/design';
import {
  confirmEmailChange,
  isValidEmail,
  linkApple,
  normalizeEmail,
  startEmailChange,
} from '@/features/auth/auth-service';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { supabase } from '@/lib/supabase';

type Step = 'view' | 'enter' | 'confirm';
const STEPS = { view: 'view', enter: 'enter', confirm: 'confirm' } as const satisfies Record<Step, Step>;

/** "Como você entra": trocar o e-mail (com código no novo e no atual) e vincular a Apple no iPhone. */
export default function SignInMethods() {
  const { t } = useTranslation('profile');
  const { space } = useTheme();
  const toast = useToast();
  const { session, data } = useMe();
  const currentEmail = session?.user.email ?? '';
  const appleLinked = Boolean(session?.user.identities?.some((i) => i.provider === 'apple'));

  const [step, setStep] = useState<Step>(STEPS.view);
  const [newEmail, setNewEmail] = useState('');
  const [sentAt, setSentAt] = useState(0);
  const [codeNew, setCodeNew] = useState('');
  const [codeCurrent, setCodeCurrent] = useState('');
  const [doneNew, setDoneNew] = useState(false);
  const [doneCurrent, setDoneCurrent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStep(STEPS.view);
    setNewEmail('');
    setCodeNew('');
    setCodeCurrent('');
    setDoneNew(false);
    setDoneCurrent(false);
    setError(null);
  };

  const sendCodes = async () => {
    if (!isValidEmail(newEmail) || normalizeEmail(newEmail) === normalizeEmail(currentEmail)) {
      setError(t('errors:email.invalid'));
      return;
    }
    setBusy(true);
    setError(null);
    const result = await startEmailChange(newEmail);
    setBusy(false);
    if (!result.ok) {
      setError(t(`errors:auth.${result.error}`));
      return;
    }
    setSentAt(Date.now());
    setStep(STEPS.confirm);
  };

  const finishIfChanged = async (accountEmail: string | null) => {
    if (accountEmail && normalizeEmail(accountEmail) === normalizeEmail(newEmail)) {
      await supabase.auth.refreshSession();
      toast.show({ message: t('signIn.changed', { email: normalizeEmail(newEmail) }) });
      reset();
    }
  };

  const confirm = async (which: 'new' | 'current', code: string) => {
    setBusy(true);
    setError(null);
    const email = which === 'new' ? newEmail : currentEmail;
    const result = await confirmEmailChange(email, code, sentAt);
    setBusy(false);
    if (!result.ok) {
      setError(t(`errors:auth.${result.error}`));
      if (which === 'new') setCodeNew('');
      else setCodeCurrent('');
      return;
    }
    if (which === 'new') setDoneNew(true);
    else setDoneCurrent(true);
    await finishIfChanged(result.value.accountEmail);
  };

  const apple = async () => {
    setBusy(true);
    const result = await linkApple();
    setBusy(false);
    if (!result.ok) {
      if (result.error !== 'cancelled') toast.show({ message: t(`errors:auth.${result.error}`) });
      return;
    }
    await supabase.auth.refreshSession();
    toast.show({ message: t('signIn.appleLinkedToast') });
  };

  return (
    <AppScreen
      partnerLight={Boolean(data?.partner)}
      mySlot={data?.couple?.mySlot ?? 1}
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('signIn.title')} />}
    >
      <View style={{ gap: space.xl }}>
        <Text tone="muted">{t('signIn.body')}</Text>

        <GlassCard padding={space.lg}>
          <ListRow title={t('signIn.email')} subtitle={currentEmail} />
          {step === STEPS.view ? (
            <Button variant="secondary" label={t('signIn.changeEmail')} onPress={() => setStep(STEPS.enter)} />
          ) : null}
        </GlassCard>

        {step === STEPS.enter ? (
          <GlassCard>
            <View style={{ gap: space.lg }}>
              <Text variant="title3">{t('signIn.changeTitle')}</Text>
              <Text tone="muted">{t('signIn.changeBody')}</Text>
              <TextField
                label={t('signIn.newEmail')}
                value={newEmail}
                onChangeText={(v) => {
                  setNewEmail(v);
                  if (error) setError(null);
                }}
                error={error}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
              />
              <Button label={t('signIn.sendCodes')} onPress={sendCodes} loading={busy} />
              <Button variant="ghost" label={t('common:actions.cancel')} onPress={reset} />
            </View>
          </GlassCard>
        ) : null}

        {step === STEPS.confirm ? (
          <GlassCard>
            <View style={{ gap: space.lg }}>
              <Text variant="title3">{t('signIn.changeTitle')}</Text>
              <View style={{ gap: space.sm }}>
                <Text variant="subhead" tone={doneNew ? 'success' : 'muted'}>
                  {t('signIn.codeNew', { email: normalizeEmail(newEmail) })}
                </Text>
                <CodeField
                  value={codeNew}
                  onChange={setCodeNew}
                  onComplete={(c) => confirm('new', c)}
                  accessibilityLabel={t('signIn.codeNew', { email: normalizeEmail(newEmail) })}
                  disabled={doneNew || busy}
                />
              </View>
              <View style={{ gap: space.sm }}>
                <Text variant="subhead" tone={doneCurrent ? 'success' : 'muted'}>
                  {t('signIn.codeCurrent', { email: currentEmail })}
                </Text>
                <CodeField
                  value={codeCurrent}
                  onChange={setCodeCurrent}
                  onComplete={(c) => confirm('current', c)}
                  accessibilityLabel={t('signIn.codeCurrent', { email: currentEmail })}
                  disabled={doneCurrent || busy}
                />
              </View>
              {error ? (
                <Text tone="danger" accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <Button variant="ghost" label={t('common:actions.cancel')} onPress={reset} />
            </View>
          </GlassCard>
        ) : null}

        <GlassCard padding={space.lg}>
          <ListRow
            title={t('signIn.apple')}
            subtitle={appleLinked ? t('signIn.appleLinked') : Platform.OS === 'ios' ? null : t('signIn.appleOnlyIos')}
          />
          {Platform.OS === 'ios' && !appleLinked ? (
            <Button variant="secondary" label={t('signIn.appleLink')} onPress={apple} loading={busy} />
          ) : null}
        </GlassCard>
      </View>
    </AppScreen>
  );
}
