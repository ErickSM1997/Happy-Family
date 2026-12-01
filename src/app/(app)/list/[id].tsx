import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pencil, Plus, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import ReorderableList, { type ReorderableListReorderEvent } from 'react-native-reorderable-list';

import { Button, Checkbox, EmptyState, IconButton, ScreenHeader, Skeleton, Text, TextField, useTheme, useToast } from '@/design';
import { type People, usePeople } from '@/features/agenda/useAgenda';
import { ListItemRow } from '@/features/lists/components/ListItemRow';
import { addItem, moveItem, restoreItem, setCheckedToEnd, softDeleteItem, toggleItem, uncheckAll } from '@/features/lists/lists-repo';
import { positionForMove, sortItems } from '@/features/lists/model';
import { useList, useListItems } from '@/features/lists/useLists';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import type { ListItemRow as Item, ListRow } from '@/lib/powersync/schema';

export default function ListScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = usePeople();
  const list = useList(id);
  const back = () => router.back();
  const header = <ScreenHeader onBack={back} backLabel={t('lists:detail.back')} />;

  if (list.isLoading || !people) {
    return (
      <AppScreen header={header}>
        <Skeleton height={200} radius={24} />
      </AppScreen>
    );
  }
  const row = list.data[0];
  if (!row || row.deleted_at) {
    return (
      <AppScreen header={header} centered>
        <EmptyState title={t('lists:detail.notFound')} actionLabel={t('lists:detail.close')} onAction={back} />
      </AppScreen>
    );
  }
  return <ListContent list={row} people={people} />;
}

function ListContent({ list, people }: { list: ListRow; people: People }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const items = useListItems(list.id);
  const [draft, setDraft] = useState('');
  const checkedToEnd = list.checked_to_end !== 0;
  const sorted = useMemo(() => sortItems(items.data, checkedToEnd), [items.data, checkedToEnd]);
  const anyChecked = sorted.some((i) => i.checked_at);

  const add = async () => {
    if (!draft.trim() || !me?.couple) return;
    const title = draft;
    setDraft('');
    await addItem(db, list.id, { title, quantity: '', note: '' }, { coupleId: me.couple.id, userId: me.userId });
  };
  const onDelete = (item: Item) => {
    softDeleteItem(db, item.id).catch(() => undefined);
    toast.show({
      message: t('lists:item.deleted'),
      actionLabel: t('lists:item.undo'),
      onAction: () => {
        restoreItem(db, item.id).catch(() => undefined);
      },
    });
  };
  const onMove = (item: Item, delta: -1 | 1) => {
    const index = sorted.findIndex((i) => i.id === item.id);
    const to = index + delta;
    if (index < 0 || to < 0 || to >= sorted.length) return;
    moveItem(db, item.id, positionForMove(sorted, item.id, to)).catch(() => undefined);
  };
  const onReorder = ({ from, to }: ReorderableListReorderEvent) => {
    const item = sorted[from];
    if (item && from !== to) moveItem(db, item.id, positionForMove(sorted, item.id, to)).catch(() => undefined);
  };

  return (
    <AppScreen
      scroll={false}
      header={
        <ScreenHeader
          onBack={() => router.back()}
          backLabel={t('lists:detail.back')}
          title={list.name ?? ''}
          trailing={
            <IconButton
              icon={Pencil}
              accessibilityLabel={t('lists:detail.edit')}
              onPress={() => router.push({ pathname: '/list/edit', params: { id: list.id } })}
              testID="list-edit"
            />
          }
        />
      }
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={t('lists:detail.addLabel')}
              placeholder={t('lists:detail.addPlaceholder')}
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={add}
              returnKeyType="done"
              submitBehavior="submit"
              maxLength={120}
              testID="list-add-input"
            />
          </View>
          <IconButton icon={Plus} variant="accent" accessibilityLabel={t('lists:detail.addButton')} onPress={add} testID="list-add" />
        </View>
      }
      testID="list-screen"
    >
      <View style={{ flex: 1, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, flexWrap: 'wrap' }}>
          <Checkbox
            checked={checkedToEnd}
            onChange={(on) => setCheckedToEnd(db, list.id, on)}
            label={t('lists:form.checkedToEnd')}
            testID="list-checked-to-end"
          />
          {anyChecked ? (
            <Button
              variant="ghost"
              icon={RotateCcw}
              label={t('lists:detail.uncheckAll')}
              onPress={async () => {
                await uncheckAll(db, list.id);
                toast.show({ message: t('lists:detail.unchecked') });
              }}
              testID="list-uncheck-all"
            />
          ) : null}
        </View>
        {sorted.length === 0 ? (
          <Text tone="muted">{t('lists:detail.empty')}</Text>
        ) : (
          <ReorderableList
            data={sorted}
            keyExtractor={(item) => item.id}
            onReorder={onReorder}
            renderItem={({ item }) => (
              <ListItemRow item={item} people={people} onToggle={(i) => toggleItem(db, i, me?.userId ?? '')} onDelete={onDelete} onMove={onMove} />
            )}
            style={{ flex: 1 }}
            // Listas da casa são curtas: desenha tudo de uma vez (busca na página e leitor de tela acham qualquer item).
            initialNumToRender={80}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
    </AppScreen>
  );
}
