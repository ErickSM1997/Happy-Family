import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, categoryColors, ScreenHeader, Text, TextField, useTheme, useToast } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';
import { CATEGORY_COLORS, type CategoryColor, saveCategory } from '@/features/agenda/events-repo';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

export default function CategoryEdit() {
  const { t } = useTranslation();
  const { colors, scheme, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [name, setName] = useState('');
  const [color, setColor] = useState<CategoryColor>('coral');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const invalid = !name.trim();

  const save = async () => {
    setTried(true);
    if (invalid || !me?.couple) return;
    setSaving(true);
    try {
      await saveCategory(db, { name, color }, { coupleId: me.couple.id, userId: me.userId });
      toast.show({ message: t('agenda:category.saved') });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('agenda:category.newTitle')} />}
      footer={<Button label={t('agenda:category.save')} onPress={save} loading={saving} testID="category-save" />}
    >
      <View style={{ gap: space.xl }}>
        <TextField
          label={t('agenda:category.name')}
          placeholder={t('agenda:category.namePlaceholder')}
          value={name}
          onChangeText={setName}
          maxLength={30}
          error={tried && invalid ? t('agenda:category.nameRequired') : null}
          testID="category-name"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('agenda:category.color')}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('agenda:category.color')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {CATEGORY_COLORS.map((key) => {
              const selected = key === color;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t(`agenda:category.colors.${key}`)}
                  onPress={() => setColor(key)}
                  style={{
                    width: MIN_TOUCH + 4,
                    height: MIN_TOUCH + 4,
                    borderRadius: (MIN_TOUCH + 4) / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: categoryColors[scheme][key].fill,
                    borderWidth: selected ? 3 : 0,
                    borderColor: colors.text,
                  }}
                >
                  {selected ? <Check size={22} color={colors.bg} strokeWidth={3} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </AppScreen>
  );
}
