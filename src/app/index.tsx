import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Skeleton, useTheme } from '@/design';
import { useSession } from '@/features/auth/session';
import { useBootstrap } from '@/features/couple/bootstrap';
import { resolveOnboardingRoute, shouldForgetPendingInvite } from '@/features/onboarding/resolve-route';
import { usePendingInvite } from '@/features/onboarding/pending-invite';
import { AppScreen } from '@/features/shell/AppScreen';

/** Porta de entrada: decide a tela conforme o que a pessoa já fez. */
export default function Index() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { session } = useSession();
  const { pendingInvite, clear } = usePendingInvite();
  const bootstrap = useBootstrap(session?.user.id);
  const forget = shouldForgetPendingInvite(bootstrap.data ?? null, pendingInvite);

  useEffect(() => {
    if (forget) clear();
  }, [forget, clear]);

  if (!session) return <Redirect href="/welcome" />;

  if (bootstrap.isError && !bootstrap.data) {
    return (
      <AppScreen centered>
        <ErrorState
          title={t('errors:generic.title')}
          message={t('errors:generic.body')}
          retryLabel={t('common:actions.retry')}
          onRetry={() => bootstrap.refetch()}
          retrying={bootstrap.isFetching}
        />
      </AppScreen>
    );
  }

  if (!bootstrap.data) {
    return (
      <AppScreen>
        <View accessibilityRole="progressbar" accessibilityLabel={t('common:loading')} style={{ gap: space.lg, paddingTop: space.xxxl }}>
          <Skeleton width="55%" height={36} />
          <Skeleton height={120} radius={24} />
          <Skeleton height={64} radius={20} />
        </View>
      </AppScreen>
    );
  }

  return <Redirect href={resolveOnboardingRoute({ hasSession: true, bootstrap: bootstrap.data, pendingInvite })} />;
}
