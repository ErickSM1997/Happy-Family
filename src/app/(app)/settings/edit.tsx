import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, ScreenHeader, useToast } from '@/design';
import { ProfileFields, useProfileForm } from '@/features/onboarding/components/ProfileForm';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { useMe } from '@/features/shell/useMe';

export default function EditProfile() {
  const { data, bootstrap } = useMe();
  if (!data) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} />;
  return <EditForm />;
}

function EditForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data, refresh } = useMe();
  const profile = data?.profile;
  const userId = data?.userId ?? '';
  const form = useProfileForm(userId, {
    name: profile?.name ?? null,
    photoPath: profile?.photoPath ?? null,
    pronoun: profile?.pronoun ?? null,
    birthday: profile?.birthday ?? null,
  });

  const save = async () => {
    if (!(await form.save())) return;
    await refresh();
    toast.show({ message: t('profile:saved') });
    router.back();
  };

  return (
    <AppScreen
      partnerLight={Boolean(data?.partner)}
      mySlot={data?.couple?.mySlot ?? 1}
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('profile:editTitle')} />}
      footer={<Button label={t('common:actions.save')} onPress={save} loading={form.saving} />}
    >
      <ProfileFields form={form} userId={userId} slot={data?.couple?.mySlot ?? 1} />
    </AppScreen>
  );
}
