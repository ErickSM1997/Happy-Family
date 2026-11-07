import { useTranslation } from 'react-i18next';

import { OfflineBanner, Screen, type ScreenProps } from '@/design';
import { useOnline } from '@/lib/network';

/** Tela do app: a do design system, com a faixa de "sem internet" quando a conexão cai. */
export function AppScreen(props: Omit<ScreenProps, 'banner'>) {
  const { t } = useTranslation();
  const online = useOnline();
  return <Screen {...props} banner={<OfflineBanner visible={!online} message={t('common:offline')} />} />;
}
