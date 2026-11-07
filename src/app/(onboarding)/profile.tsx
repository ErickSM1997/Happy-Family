import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text, useTheme } from '@/design';
import { ProfileFields, useProfileForm } from '@/features/onboarding/components/ProfileForm';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';

export default function OnboardingProfile() {
  const { data, bootstrap } = useMe();
  if (!data) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;
  return <ProfileStep userId={data.userId} />;
}

function ProfileStep({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data, refresh } = useMe();
  const profile = data?.profile;
  const form = useProfileForm(userId, {
    name: profile?.name ?? null,
    photoPath: profile?.photoPath ?? null,
    pronoun: profile?.pronoun ?? null,
    birthday: profile?.birthday ?? null,
  });

  const submit = async () => {
    if (!(await form.save())) return;
    await refresh();
    router.replace('/');
  };

  return (
    <AppScreen footer={<Button label={t('onboarding:profile.submit')} onPress={submit} loading={form.saving} testID="profile-submit" />}>
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title1">{t('onboarding:profile.title')}</Text>
          <Text tone="muted">{t('onboarding:profile.body')}</Text>
        </View>
        <ProfileFields form={form} userId={userId} slot={data?.couple?.mySlot ?? 1} />
      </View>
    </AppScreen>
  );
}
