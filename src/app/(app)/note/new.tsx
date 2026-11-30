import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, TextField, useTheme } from '@/design';
import { createNote, NOTE_MAX } from '@/features/notes/notes-repo';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

/** Folha de deixar um recado. */
export default function NewNote() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const partner = me?.partner?.name ?? t('common:partnerFallback');

  const save = async () => {
    if (!text.trim()) {
      setError(t('notes:sheet.required'));
      return;
    }
    if (!me?.couple) return;
    await createNote(db, { coupleId: me.couple.id, userId: me.userId, text });
    router.back();
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('notes:sheet.title')} />} testID="note-new-sheet">
      <View style={{ gap: space.lg }}>
        <TextField
          label={t('notes:sheet.label', { name: partner })}
          placeholder={t('notes:sheet.placeholder')}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(null);
          }}
          maxLength={NOTE_MAX}
          multiline
          error={error ?? undefined}
          testID="note-text"
        />
        <Button label={t('notes:sheet.save')} onPress={save} testID="note-save" />
      </View>
    </AppScreen>
  );
}
