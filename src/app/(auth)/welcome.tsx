import { router } from 'expo-router';
import { Mail } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/design';
import { WelcomePager } from '@/features/onboarding/components/WelcomePager';
import { usePendingInvite } from '@/features/onboarding/pending-invite';
import { AppScreen } from '@/features/shell/AppScreen';

export default function Welcome() {
  const { t } = useTranslation('onboarding');
  const { pendingInvite, remember } = usePendingInvite();

  return (
    <AppScreen
      scroll={false}
      testID="welcome"
      footer={
        <>
          <Button label={t('welcome.start')} onPress={() => router.push('/email')} testID="welcome-start" />
          <Button
            label={t('welcome.haveCode')}
            variant="secondary"
            icon={Mail}
            testID="welcome-have-code"
            onPress={async () => {
              // Guarda a intenção (o código, se veio de um link, continua guardado).
              if (!pendingInvite) await remember(null);
              router.push('/email');
            }}
          />
        </>
      }
    >
      <WelcomePager />
    </AppScreen>
  );
}
