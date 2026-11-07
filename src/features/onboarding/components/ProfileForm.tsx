import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChipGroup, TextField, useTheme, useToast } from '@/design';
import type { Pronoun } from '@/features/couple/bootstrap';
import { updateProfile } from '@/features/couple/couple-api';
import { deviceTimeZone, localDateIn } from '@/features/couple/days';

import { composeBirthday, splitBirthday } from '../birthday';
import { BirthdayField } from './BirthdayField';
import { PhotoPicker } from './PhotoPicker';

export type ProfileInitial = {
  name: string | null;
  photoPath: string | null;
  pronoun: Pronoun | null;
  birthday: string | null;
};

const PRONOUNS: readonly Pronoun[] = ['she', 'he', 'they', 'none'];

/** Estado e gravação do perfil (nome obrigatório; foto, pronome e aniversário opcionais). */
export function useProfileForm(userId: string, initial: ProfileInitial) {
  const { t } = useTranslation();
  const toast = useToast();
  const [name, setName] = useState(initial.name ?? '');
  const [photoPath, setPhotoPath] = useState(initial.photoPath);
  const [pronoun, setPronoun] = useState<Pronoun | null>(initial.pronoun);
  const [birthdayParts, setBirthdayParts] = useState(splitBirthday(initial.birthday));
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const birthday = composeBirthday(birthdayParts, localDateIn(deviceTimeZone()));

  const save = async (): Promise<boolean> => {
    if (!name.trim()) {
      setNameError(t('onboarding:profile.nameRequired'));
      return false;
    }
    if (!birthday.valid) return false;
    setSaving(true);
    const result = await updateProfile(userId, {
      name: name.trim(),
      photoPath,
      pronoun,
      birthday: birthday.value,
      timezone: deviceTimeZone(),
    });
    setSaving(false);
    if (!result.ok) {
      toast.show({ message: t(result.error === 'offline' ? 'errors:offline.body' : 'errors:profile.save') });
      return false;
    }
    return true;
  };

  return {
    state: { name, photoPath, pronoun, birthdayParts, nameError, birthdayInvalid: !birthday.valid },
    set: {
      name: (v: string) => {
        setName(v);
        if (nameError) setNameError(null);
      },
      photoPath: setPhotoPath,
      pronoun: setPronoun,
      birthdayParts: setBirthdayParts,
    },
    save,
    saving,
  };
}

type Form = ReturnType<typeof useProfileForm>;

export function ProfileFields({ form, userId, slot }: { form: Form; userId: string; slot: 1 | 2 }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { state, set } = form;
  return (
    <View style={{ gap: space.xl }}>
      <PhotoPicker userId={userId} name={state.name} photoPath={state.photoPath} slot={slot} onChange={set.photoPath} />
      <TextField
        label={t('onboarding:profile.nameLabel')}
        placeholder={t('onboarding:profile.namePlaceholder')}
        value={state.name}
        onChangeText={set.name}
        error={state.nameError}
        maxLength={40}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
        returnKeyType="done"
      />
      <View style={{ gap: space.sm }}>
        <ChipGroup
          accessibilityLabel={t('onboarding:profile.pronounLabel')}
          options={PRONOUNS.map((p) => ({ value: p, label: t(`common:pronouns.${p}`) }))}
          value={state.pronoun}
          onChange={set.pronoun}
        />
      </View>
      <BirthdayField parts={state.birthdayParts} onChange={set.birthdayParts} invalid={state.birthdayInvalid} />
    </View>
  );
}
