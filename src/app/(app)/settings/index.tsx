import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { Bell, CalendarHeart, Globe, Globe2, KeyRound, LogOut, Ticket, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Avatar, Button, GlassCard, ListRow, ScreenHeader, Text, useTheme } from '@/design';
import { signOut } from '@/features/auth/auth-service';
import { usePhotoUrl } from '@/features/couple/photo';
import { usePendingInvite } from '@/features/onboarding/pending-invite';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';
import { formatLongDate } from '@/lib/format';
import { unregisterPush } from '@/lib/notifications/register';

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const { session, data, bootstrap } = useMe();
  const { remember } = usePendingInvite();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  // Alterações deste celular que ainda não chegaram ao servidor: sair apaga o banco local.
  const [unsent, setUnsent] = useState(0);
  const db = usePowerSync();
  const photo = usePhotoUrl(data?.profile.photoPath);

  const askSignOut = () => {
    setConfirmingSignOut(true);
    db.getUploadQueueStats()
      .then((stats) => setUnsent(stats.count))
      .catch(() => setUnsent(0));
  };

  if (!data?.couple) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;
  const { profile, couple, partner } = data;

  return (
    <AppScreen
      partnerLight={Boolean(partner)}
      mySlot={couple.mySlot}
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('profile:title')} />}
    >
      <View style={{ gap: space.xl }}>
        <GlassCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
            <Avatar name={profile.name} photoUrl={photo} slot={couple.mySlot} size={64} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <Text variant="title3">{profile.name}</Text>
              <Text variant="subhead" tone="muted">
                {session?.user.email ?? ''}
              </Text>
            </View>
          </View>
          <View style={{ marginTop: space.lg }}>
            <Button variant="secondary" label={t('profile:edit')} onPress={() => router.push('/settings/edit')} />
          </View>
        </GlassCard>

        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('profile:couple.title')}</Text>
          <GlassCard padding={space.lg}>
            {partner ? (
              <>
                <ListRow
                  testID="settings-partner"
                  title={t('profile:couple.connectedWith', { name: partner.name ?? t('common:partnerFallback') })}
                  subtitle={t('profile:couple.since', { date: formatLongDate(couple.startedOn, i18n.language) })}
                  leading={<Avatar name={partner.name} slot={partner.slot} size={40} />}
                />
                <ListRow
                  icon={CalendarHeart}
                  title={t('profile:couple.startDate')}
                  subtitle={formatLongDate(couple.startedOn, i18n.language)}
                  onPress={() => router.push('/settings/start-date')}
                />
                <ListRow
                  icon={Globe2}
                  title={t('profile:distance.row')}
                  subtitle={t(couple.distanceMode ? 'profile:distance.rowOn' : 'profile:distance.rowOff')}
                  onPress={() => router.push('/settings/distance')}
                  testID="settings-distance"
                />
              </>
            ) : (
              <>
                <ListRow title={t('profile:couple.solo')} subtitle={t('profile:couple.soloHint')} />
                <ListRow icon={UserPlus} title={t('profile:couple.invite')} onPress={() => router.push('/invite')} />
                <ListRow
                  icon={Ticket}
                  title={t('profile:couple.enterCode')}
                  onPress={async () => {
                    await remember(null);
                    router.push('/join');
                  }}
                />
                <ListRow
                  icon={CalendarHeart}
                  title={t('profile:couple.startDate')}
                  subtitle={formatLongDate(couple.startedOn, i18n.language)}
                  onPress={() => router.push('/settings/start-date')}
                />
              </>
            )}
          </GlassCard>
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('profile:account.title')}</Text>
          <GlassCard padding={space.lg}>
            <ListRow icon={KeyRound} title={t('profile:account.signIn')} onPress={() => router.push('/settings/sign-in')} />
            <ListRow
              icon={Bell}
              title={t('notifications:settings.row')}
              onPress={() => router.push('/settings/notifications')}
              testID="settings-notifications"
            />
            <ListRow
              icon={Globe}
              title={t('profile:account.language')}
              value={t(`common:languages.${i18n.language}`)}
              onPress={() => router.push('/settings/language')}
            />
            <ListRow
              icon={LogOut}
              title={t('profile:account.signOut')}
              tone="danger"
              onPress={askSignOut}
              testID="settings-sign-out"
            />
          </GlassCard>
        </View>

        {confirmingSignOut ? (
          <GlassCard>
            <View style={{ gap: space.md }} accessibilityRole="alert">
              <Text variant="title3">{t('profile:account.signOutTitle')}</Text>
              <Text tone="muted">
                {unsent > 0 ? t('profile:account.signOutUnsent', { count: unsent }) : t('profile:account.signOutBody')}
              </Text>
              <Button
                variant="danger"
                label={t(unsent > 0 ? 'profile:account.signOutAnyway' : 'profile:account.signOutConfirm')}
                loading={signingOut}
                testID="settings-sign-out-confirm"
                onPress={async () => {
                  setSigningOut(true);
                  await unregisterPush().catch(() => undefined);
                  await signOut();
                }}
              />
              <Button variant="ghost" label={t('common:actions.cancel')} onPress={() => setConfirmingSignOut(false)} />
            </View>
          </GlassCard>
        ) : null}
      </View>
    </AppScreen>
  );
}
