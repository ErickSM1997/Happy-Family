import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, Button, useTheme, useToast } from '@/design';
import { uploadAvatar } from '@/features/couple/couple-api';
import { usePhotoUrl } from '@/features/couple/photo';

export type PhotoPickerProps = {
  userId: string;
  name: string;
  photoPath: string | null;
  slot: 1 | 2;
  onChange: (path: string | null) => void;
};

/** Foto do perfil: escolhe da galeria com recorte quadrado, reduz para 512 px e envia. */
export function PhotoPicker({ userId, name, photoPath, slot, onChange }: PhotoPickerProps) {
  const { t } = useTranslation('onboarding');
  const { colors, space } = useTheme();
  const toast = useToast();
  const url = usePhotoUrl(photoPath);
  const [uploading, setUploading] = useState(false);

  const pick = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setUploading(true);
    const uploaded = await uploadAvatar(userId, asset.uri);
    setUploading(false);
    if (!uploaded.ok) {
      toast.show({ message: t(uploaded.error === 'offline' ? 'errors:offline.body' : 'errors:profile.photo') });
      return;
    }
    onChange(uploaded.value);
  };

  return (
    <View style={{ alignItems: 'center', gap: space.xs }}>
      <Pressable
        onPress={pick}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel={photoPath ? t('profile.changePhoto') : t('profile.addPhoto')}
        accessibilityState={{ busy: uploading }}
      >
        <Avatar name={name} photoUrl={url} slot={slot} size={104} />
        <View
          style={{
            position: 'absolute',
            end: 0,
            bottom: 0,
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: colors.bg,
          }}
        >
          {uploading ? <ActivityIndicator color={colors.onAccent} /> : <Camera size={18} color={colors.onAccent} strokeWidth={2.2} />}
        </View>
      </Pressable>
      {photoPath ? (
        <Button variant="ghost" label={t('profile.removePhoto')} onPress={() => onChange(null)} />
      ) : (
        <Button variant="ghost" label={t('profile.addPhoto')} onPress={pick} loading={uploading} />
      )}
    </View>
  );
}
