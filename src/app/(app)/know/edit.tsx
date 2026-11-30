import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, TextField, useTheme, useToast } from '@/design';
import { KNOW_FIELDS, type KnowField, saveKnowCard } from '@/features/know/know-repo';
import { useKnowCards } from '@/features/know/useKnow';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

/** Folha de preencher o "o que saber sobre mim". */
export default function EditKnow() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const { mine } = useKnowCards();
  const [edits, setEdits] = useState<Partial<Record<KnowField, string>>>({});
  const value = (key: KnowField) => edits[key] ?? mine?.[key] ?? '';

  const save = async () => {
    if (!me?.couple) return;
    await saveKnowCard(db, { coupleId: me.couple.id, userId: me.userId, fields: edits });
    toast.show({ message: t('know:saved', { name: me.partner?.name ?? t('common:partnerFallback') }) });
    router.back();
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('know:editTitle')} />} testID="know-edit-sheet">
      <View style={{ gap: space.lg }}>
        {KNOW_FIELDS.map((key) => (
          <TextField
            key={key}
            label={t(`know:fields.${key}`)}
            placeholder={t(`know:placeholders.${key}`)}
            value={value(key)}
            onChangeText={(text) => setEdits((prev) => ({ ...prev, [key]: text }))}
            maxLength={key === 'notes' ? 2000 : 300}
            multiline={key === 'notes'}
            testID={`know-${key}`}
          />
        ))}
        <Button label={t('know:save')} onPress={save} testID="know-save" />
      </View>
    </AppScreen>
  );
}
