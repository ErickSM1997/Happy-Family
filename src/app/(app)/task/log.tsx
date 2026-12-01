import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, Segmented, Text, TextField, useTheme, useToast } from '@/design';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { type Effort, EFFORTS, effortWords, suggestEffort } from '@/features/tasks/effort';
import { logDone } from '@/features/tasks/tasks-repo';

/** Folha "Eu que lembrei": registrar algo resolvido fora do app. */
export default function LogDone() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [title, setTitle] = useState('');
  const [effort, setEffort] = useState<Effort>(2);
  const [chosen, setChosen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim()) {
      setError(t('tasks:log.required'));
      return;
    }
    if (!me?.couple) return;
    await logDone(db, { title, effort }, { coupleId: me.couple.id, userId: me.userId, partnerId: me.partner?.id ?? null });
    toast.show({ message: t('tasks:log.saved') });
    router.back();
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('tasks:log.title')} />} testID="task-log-sheet">
      <View style={{ gap: space.lg }}>
        <TextField
          label={t('tasks:log.name')}
          placeholder={t('tasks:log.namePlaceholder')}
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            setError(null);
            if (!chosen) setEffort(suggestEffort(value, effortWords(i18n.language)));
          }}
          maxLength={120}
          error={error ?? undefined}
          testID="task-log-title"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('tasks:effort.label')}</Text>
          <Segmented
            accessibilityLabel={t('tasks:effort.label')}
            options={EFFORTS.map((e) => ({ value: String(e), label: t(`tasks:effort.levels.${e}`) }))}
            value={String(effort)}
            onChange={(v) => {
              setChosen(true);
              setEffort(Number(v) as Effort);
            }}
          />
          <Text variant="footnote" tone="muted">
            {t('tasks:log.hint')}
          </Text>
        </View>
        <Button label={t('tasks:log.save')} onPress={save} testID="task-log-save" />
      </View>
    </AppScreen>
  );
}
