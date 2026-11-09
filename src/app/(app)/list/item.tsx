import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, ScreenHeader, Skeleton, TextField, useTheme, useToast } from '@/design';
import { type ItemInput, restoreItem, saveItem, softDeleteItem } from '@/features/lists/lists-repo';
import { useListItem } from '@/features/lists/useLists';
import { AppScreen } from '@/features/shell/AppScreen';

export default function ListItemScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading } = useListItem(id);
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('lists:item.editTitle')} />;
  if (isLoading) {
    return (
      <AppScreen header={header}>
        <Skeleton height={160} radius={24} />
      </AppScreen>
    );
  }
  const item = data[0];
  if (!item || item.deleted_at) {
    return (
      <AppScreen header={header} centered>
        <EmptyState title={t('lists:detail.notFound')} actionLabel={t('lists:detail.close')} onAction={() => router.back()} />
      </AppScreen>
    );
  }
  return <ItemForm id={item.id} initial={{ title: item.title ?? '', quantity: item.quantity ?? '', note: item.note ?? '' }} header={header} />;
}

function ItemForm({ id, initial, header }: { id: string; initial: ItemInput; header: React.ReactNode }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const [input, setInput] = useState(initial);
  const [tried, setTried] = useState(false);
  const invalid = !input.title.trim();

  const save = async () => {
    setTried(true);
    if (invalid) return;
    await saveItem(db, id, input);
    router.back();
  };
  const remove = async () => {
    await softDeleteItem(db, id);
    router.back();
    toast.show({
      message: t('lists:item.deleted'),
      actionLabel: t('lists:item.undo'),
      onAction: () => {
        restoreItem(db, id).catch(() => undefined);
      },
    });
  };

  return (
    <AppScreen header={header} footer={<Button label={t('lists:item.save')} onPress={save} testID="item-save" />}>
      <View style={{ gap: space.xl }}>
        <TextField
          label={t('lists:item.title')}
          value={input.title}
          onChangeText={(title) => setInput((p) => ({ ...p, title }))}
          maxLength={120}
          error={tried && invalid ? t('lists:item.titleRequired') : null}
          testID="item-title"
        />
        <TextField
          label={t('lists:item.quantity')}
          placeholder={t('lists:item.quantityPlaceholder')}
          value={input.quantity}
          onChangeText={(quantity) => setInput((p) => ({ ...p, quantity }))}
          maxLength={30}
          testID="item-quantity"
        />
        <TextField
          label={t('lists:item.note')}
          placeholder={t('lists:item.notePlaceholder')}
          value={input.note}
          onChangeText={(note) => setInput((p) => ({ ...p, note }))}
          maxLength={500}
          multiline
        />
        <Button label={t('lists:item.delete')} icon={Trash2} variant="danger" onPress={remove} testID="item-delete" />
      </View>
    </AppScreen>
  );
}
