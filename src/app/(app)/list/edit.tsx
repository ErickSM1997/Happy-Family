import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Checkbox, ChipGroup, ScreenHeader, Skeleton, Text, TextField, useTheme, useToast } from '@/design';
import { MIN_TOUCH } from '@/design/tokens';
import { LIST_ICONS } from '@/features/lists/icons';
import { type ListInput, restoreList, saveList, softDeleteList } from '@/features/lists/lists-repo';
import { KIND_ICON, LIST_ICON_KEYS, LIST_KINDS, type ListKind } from '@/features/lists/model';
import { useList } from '@/features/lists/useLists';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

export default function ListEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, isLoading } = useList(id);
  const { t } = useTranslation();
  if (id && isLoading) {
    return (
      <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} />}>
        <Skeleton height={200} radius={24} />
      </AppScreen>
    );
  }
  const row = id ? data[0] : undefined;
  const initial: ListInput = row
    ? { id: row.id, name: row.name ?? '', kind: (row.kind ?? 'custom') as ListKind, icon: row.icon, checkedToEnd: row.checked_to_end !== 0 }
    : { name: '', kind: 'grocery', icon: null, checkedToEnd: true };
  return <ListForm initial={initial} />;
}

function ListForm({ initial }: { initial: ListInput }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const [input, setInput] = useState(initial);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const editing = Boolean(initial.id);
  const icon = input.icon ?? KIND_ICON[input.kind];
  const invalid = !input.name.trim();

  const save = async () => {
    setTried(true);
    if (invalid || !me?.couple) return;
    setSaving(true);
    try {
      const id = await saveList(db, { ...input, icon }, { coupleId: me.couple.id, userId: me.userId });
      toast.show({ message: t('lists:form.saved') });
      if (editing) router.back();
      else router.replace({ pathname: '/list/[id]', params: { id } });
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!initial.id) return;
    const listId = initial.id;
    await softDeleteList(db, listId);
    router.dismissTo('/todo');
    toast.show({
      message: t('lists:form.deleted'),
      actionLabel: t('lists:form.undo'),
      onAction: () => {
        restoreList(db, listId).catch(() => undefined);
      },
    });
  };

  return (
    <AppScreen
      header={
        <ScreenHeader
          onBack={() => router.back()}
          backLabel={t('common:actions.back')}
          title={t(editing ? 'lists:form.editTitle' : 'lists:form.newTitle')}
        />
      }
      footer={<Button label={t('lists:form.save')} onPress={save} loading={saving} testID="list-save" />}
      testID="list-form"
    >
      <View style={{ gap: space.xl }}>
        <TextField
          label={t('lists:form.name')}
          placeholder={t('lists:form.namePlaceholder')}
          value={input.name}
          onChangeText={(name) => setInput((p) => ({ ...p, name }))}
          maxLength={60}
          error={tried && invalid ? t('lists:form.nameRequired') : null}
          testID="list-name"
        />
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('lists:kinds.label')}</Text>
          <ChipGroup
            accessibilityLabel={t('lists:kinds.label')}
            options={LIST_KINDS.map((k) => ({ value: k, label: t(`lists:kinds.${k}`) }))}
            value={input.kind}
            onChange={(kind) => setInput((p) => ({ ...p, kind: kind ?? p.kind, icon: null }))}
          />
        </View>
        <View style={{ gap: space.sm }}>
          <Text variant="headline">{t('lists:icons.label')}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('lists:icons.label')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {LIST_ICON_KEYS.map((key) => {
              const Icon = LIST_ICONS[key];
              const selected = key === icon;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={t(`lists:icons.${key}`)}
                  onPress={() => setInput((p) => ({ ...p, icon: key }))}
                  style={{
                    width: MIN_TOUCH + 4,
                    height: MIN_TOUCH + 4,
                    borderRadius: radius.field,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: selected ? colors.accent : colors.glass,
                    borderWidth: 1,
                    borderColor: selected ? colors.accent : colors.glassBorder,
                  }}
                >
                  <Icon size={22} color={selected ? colors.onAccent : colors.text} />
                </Pressable>
              );
            })}
          </View>
        </View>
        <Checkbox
          checked={input.checkedToEnd}
          onChange={(checkedToEnd) => setInput((p) => ({ ...p, checkedToEnd }))}
          label={t('lists:form.checkedToEnd')}
        />
        {editing ? <Button label={t('lists:form.delete')} icon={Trash2} variant="danger" onPress={remove} testID="list-delete" /> : null}
      </View>
    </AppScreen>
  );
}
