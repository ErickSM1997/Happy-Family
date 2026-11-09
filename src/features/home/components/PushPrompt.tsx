import { BellRing } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, GlassCard, Text, useTheme } from '@/design';
import { kv } from '@/lib/kv';
import { pushPermission, registerForPush } from '@/lib/notifications/register';

const DISMISSED = 'push:prompt-dismissed';

/** Convite gentil para ativar os avisos (só no celular, só enquanto a permissão não foi pedida). */
export function PushPrompt() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([pushPermission(), kv.get(DISMISSED)])
      .then(([status, dismissed]) => {
        if (alive) setVisible(status === 'undetermined' && !dismissed);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!visible) return null;
  return (
    <GlassCard testID="push-prompt">
      <View style={{ gap: space.md }}>
        <Text variant="headline">{t('notifications:prompt.title')}</Text>
        <Text tone="muted">{t('notifications:prompt.body')}</Text>
        <Button
          icon={BellRing}
          label={t('notifications:prompt.enable')}
          onPress={async () => {
            await registerForPush(t('notifications:channel'));
            setVisible(false);
          }}
        />
        <Button
          variant="ghost"
          label={t('notifications:prompt.later')}
          onPress={() => {
            kv.set(DISMISSED, '1').catch(() => undefined);
            setVisible(false);
          }}
        />
      </View>
    </GlassCard>
  );
}
