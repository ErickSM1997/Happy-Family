import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, IconButton, ScreenHeader, Text, TextField, useTheme } from '@/design';
import { MAX_OPTIONS, MIN_OPTIONS, type PollErrors, validatePoll } from '@/features/polls/model';
import { createPoll } from '@/features/polls/polls-repo';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

/** Folha de criar enquete: a pergunta e de 2 a 4 opções. */
export default function NewPoll() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [errors, setErrors] = useState<PollErrors>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const found = validatePoll({ question, options });
    setErrors(found);
    if (Object.keys(found).length || !me?.couple) return;
    setSaving(true);
    try {
      const id = await createPoll(db, { coupleId: me.couple.id, question, options });
      router.replace({ pathname: '/poll/[id]', params: { id } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('polls:new.title')} />} testID="poll-new">
      <View style={{ gap: space.lg }}>
        <TextField
          label={t('polls:new.question')}
          placeholder={t('polls:new.questionPlaceholder')}
          value={question}
          onChangeText={setQuestion}
          maxLength={120}
          error={errors.question ? t(`polls:new.errors.${errors.question}`) : undefined}
          testID="poll-question"
        />
        {options.map((value, index) => (
          <View key={index} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <TextField
                label={t('polls:new.option', { n: index + 1 })}
                value={value}
                onChangeText={(text) => setOptions((list) => list.map((o, i) => (i === index ? text : o)))}
                maxLength={60}
                testID={`poll-option-input-${index}`}
              />
            </View>
            {options.length > MIN_OPTIONS ? (
              <IconButton
                icon={X}
                variant="plain"
                accessibilityLabel={t('polls:new.removeOption', { n: index + 1 })}
                onPress={() => setOptions((list) => list.filter((_, i) => i !== index))}
              />
            ) : null}
          </View>
        ))}
        {errors.options ? <Text tone="danger">{t(`polls:new.errors.${errors.options}`)}</Text> : null}
        {options.length < MAX_OPTIONS ? (
          <Button variant="ghost" icon={Plus} label={t('polls:new.addOption')} onPress={() => setOptions((list) => [...list, ''])} />
        ) : null}
        <Button label={t('polls:new.create')} onPress={save} loading={saving} testID="poll-create" />
      </View>
    </AppScreen>
  );
}
