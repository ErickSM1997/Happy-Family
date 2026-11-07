import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ErrorState, Skeleton, useTheme } from '@/design';

import { AppScreen } from './AppScreen';

/** Esqueleto enquanto carrega (nunca tela em branco) ou erro com "Tentar de novo". */
export function LoadingScreen({ error, onRetry, retrying }: { error?: boolean; onRetry?: () => void; retrying?: boolean }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  if (error && onRetry) {
    return (
      <AppScreen centered>
        <ErrorState
          title={t('errors:generic.title')}
          message={t('errors:generic.body')}
          retryLabel={t('common:actions.retry')}
          onRetry={onRetry}
          retrying={retrying}
        />
      </AppScreen>
    );
  }
  return (
    <AppScreen>
      <View accessibilityRole="progressbar" accessibilityLabel={t('common:loading')} style={{ gap: space.lg, paddingTop: space.xxl }}>
        <Skeleton width="55%" height={36} />
        <Skeleton height={140} radius={24} />
        <Skeleton height={64} radius={20} />
      </View>
    </AppScreen>
  );
}
