import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Copy, QrCode, Share2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button, GlassCard, IllustrationInvite, ScreenHeader, Skeleton, Text, useTheme, useToast } from '@/design';
import { createInvite } from '@/features/couple/couple-api';
import { formatInviteCode, inviteLink } from '@/features/couple/invite-code';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';
import { config } from '@/lib/config';
import { formatDayMonth } from '@/lib/format';

/** Enquanto esta tela está aberta, confere a cada 4 s se o par já entrou. */
const POLL_MS = 4000;

export default function InviteScreen() {
  const { t, i18n } = useTranslation();
  const { colors, space, type } = useTheme();
  const toast = useToast();
  const { data, bootstrap, refresh } = useMe();
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState(false);
  const requested = useRef(false);

  const partner = data?.partner ?? null;
  const current = invite ?? (data?.invite && new Date(data.invite.expiresAt) > new Date() ? data.invite : null);

  const generate = async () => {
    setCreating(true);
    setError(null);
    const result = await createInvite();
    setCreating(false);
    if (result.ok) {
      setInvite(result.value);
      await refresh();
      return;
    }
    if (result.error === 'couple_full') {
      await refresh();
      return;
    }
    setError(t(`errors:invite.${result.error}`));
  };

  // Antes de decidir, busca o estado atual: abrir esta tela de novo não pode trocar
  // o código que já foi enviado ao par.
  useEffect(() => {
    refresh().finally(() => setFresh(true));
  }, [refresh]);

  // Sem convite válido (conferido no servidor): cria um.
  useEffect(() => {
    if (!fresh || !data || partner || current || requested.current) return;
    requested.current = true;
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh, data, partner, current]);

  // O par entrou: celebração.
  useEffect(() => {
    if (partner) router.replace({ pathname: '/connected', params: { name: partner.name ?? '' } });
  }, [partner]);

  useEffect(() => {
    const id = setInterval(() => refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  if (!data) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;

  const link = current ? inviteLink(current.code, config.inviteBaseUrl) : '';
  const message = current
    ? t('onboarding:invite.shareMessage', { appName: t('common:appName'), code: formatInviteCode(current.code), link })
    : '';

  const share = async () => {
    try {
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(message);
      toast.show({ message: t('onboarding:invite.copied') });
    }
  };

  const copy = async () => {
    if (!current) return;
    await Clipboard.setStringAsync(current.code);
    toast.show({ message: t('onboarding:invite.copied') });
  };

  return (
    <AppScreen
      partnerLight={false}
      mySlot={data.couple?.mySlot ?? 1}
      header={
        router.canGoBack() ? <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} /> : undefined
      }
      footer={
        <>
          <Button label={t('onboarding:invite.share')} icon={Share2} onPress={share} disabled={!current} testID="invite-share" />
          <Button variant="ghost" label={t('onboarding:invite.later')} onPress={() => router.dismissTo('/home')} testID="invite-later" />
        </>
      }
    >
      <View style={{ gap: space.xl }}>
        <View style={{ alignItems: 'center' }}>
          <IllustrationInvite size={180} />
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:invite.title')}</Text>
          <Text tone="muted">{t('onboarding:invite.body')}</Text>
        </View>
        <GlassCard>
          <View style={{ alignItems: 'center', gap: space.md }}>
            <Text variant="subhead" tone="muted">
              {t('onboarding:invite.codeLabel')}
            </Text>
            {current ? (
              <Text
                testID="invite-code"
                accessibilityLabel={current.code.split('').join(' ')}
                style={[type.display, { letterSpacing: 4, color: colors.text }]}
                selectable
              >
                {formatInviteCode(current.code)}
              </Text>
            ) : (
              <View accessibilityRole="progressbar" accessibilityLabel={t('common:loading')}>
                <Skeleton width={200} height={type.display.lineHeight} />
              </View>
            )}
            {current ? (
              <Text variant="footnote" tone="muted">
                {t('onboarding:invite.expires', { date: formatDayMonth(current.expiresAt, i18n.language) })}
              </Text>
            ) : null}
            {showQr && current ? (
              <View accessible accessibilityLabel={t('onboarding:invite.qrLabel')} style={{ padding: space.md, backgroundColor: colors.surface, borderRadius: 16 }}>
                <QRCode value={link} size={180} color={colors.text} backgroundColor={colors.surface} />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button variant="secondary" icon={Copy} label={t('onboarding:invite.copy')} onPress={copy} disabled={!current} />
              <Button
                variant="secondary"
                icon={QrCode}
                label={showQr ? t('onboarding:invite.hideQr') : t('onboarding:invite.showQr')}
                onPress={() => setShowQr((v) => !v)}
                disabled={!current}
              />
            </View>
          </View>
        </GlassCard>
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Text variant="footnote" tone="muted" align="center">
          {t('onboarding:invite.waiting')}
        </Text>
        <Button variant="ghost" label={t('onboarding:invite.newCode')} onPress={generate} loading={creating} />
      </View>
    </AppScreen>
  );
}
