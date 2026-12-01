import { router } from 'expo-router';
import { UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GlassCard, ListRow, Text, useTheme } from '@/design';
import { AppScreen } from '@/features/shell/AppScreen';
import { TAB_BAR_SPACE } from '@/features/shell/modules';
import { useMe } from '@/features/shell/useMe';
import { UsLinks } from '@/features/us/UsLinks';

export default function More() {
  const { t } = useTranslation('profile');
  const { space } = useTheme();
  const { data } = useMe();
  return (
    <AppScreen partnerLight={Boolean(data?.partner)} mySlot={data?.couple?.mySlot ?? 1} bottomInset={TAB_BAR_SPACE}>
      <View style={{ gap: space.xl }}>
        <Text variant="title1">{t('more.title')}</Text>
        <GlassCard padding={space.lg}>
          <ListRow
            testID="more-profile"
            icon={UserRound}
            title={t('more.profile')}
            subtitle={t('more.profileHint')}
            onPress={() => router.push('/settings')}
          />
        </GlassCard>
        {data?.couple ? <UsLinks /> : null}
      </View>
    </AppScreen>
  );
}
