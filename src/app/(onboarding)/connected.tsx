import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Confetti, IllustrationCelebrate, Text, useTheme } from '@/design';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { haptics } from '@/lib/haptics';

/** Celebração: a segunda luz acende quando o par entra. */
export default function ConnectedScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { name } = useLocalSearchParams<{ name?: string }>();
  const { data } = useMe();
  const [lit, setLit] = useState(false);
  const [burst, setBurst] = useState(0);
  const partnerName = (typeof name === 'string' && name) || data?.partner?.name || t('common:partnerFallback');

  useEffect(() => {
    haptics.success();
    const id = setTimeout(() => {
      setLit(true);
      setBurst(1);
    }, 120);
    return () => clearTimeout(id);
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <AppScreen
        centered
        partnerLight={lit}
        mySlot={data?.couple?.mySlot ?? 1}
        footer={<Button label={t('onboarding:connected.cta')} onPress={() => router.dismissTo('/home')} testID="connected-cta" />}
      >
        <View style={{ alignItems: 'center', gap: space.xl }} testID="connected">
          <IllustrationCelebrate size={220} />
          <View style={{ gap: space.md, alignItems: 'center' }}>
            <Text variant="display" align="center">
              {t('onboarding:connected.title')}
            </Text>
            <Text tone="muted" align="center">
              {t('onboarding:connected.body', { name: partnerName })}
            </Text>
          </View>
        </View>
      </AppScreen>
      <Confetti burst={burst} />
    </View>
  );
}
