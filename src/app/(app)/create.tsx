import { router, useLocalSearchParams } from 'expo-router';
import { CalendarPlus, ChevronRight, ListPlus, type LucideIcon, Plus, SquareCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ListRow, ScreenHeader, Text, useTheme } from '@/design';
import { listIcon } from '@/features/lists/icons';
import { useLists } from '@/features/lists/useLists';
import { AppScreen } from '@/features/shell/AppScreen';

function Option({ icon: Icon, title, hint, onPress, testID }: { icon: LucideIcon; title: string; hint: string; onPress: () => void; testID: string }) {
  const { colors, radius, space } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.lg,
        padding: space.lg,
        borderRadius: radius.row,
        backgroundColor: pressed ? colors.glassHighlight : colors.surface,
        borderWidth: 1,
        borderColor: colors.surfaceBorder,
      })}
    >
      <Icon size={26} color={colors.accentInk} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline">{title}</Text>
        <Text variant="subhead" tone="muted">
          {hint}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

/** Criação rápida (o "+" do Início): tarefa, evento ou item de lista. */
export default function CreateSheet() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { step } = useLocalSearchParams<{ step?: string }>();
  const [choosingList, setChoosingList] = useState(step === 'item');
  const lists = useLists();

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('home:create.close')} title={t('home:create.title')} />} testID="create-sheet">
      {choosingList ? (
        <View style={{ gap: space.md }}>
          <Text variant="title3">{t('home:create.chooseList')}</Text>
          {lists.data.map((list) => (
            <ListRow
              key={list.id}
              icon={listIcon(list.icon)}
              title={list.name ?? ''}
              subtitle={list.total > 0 ? t('lists:count', { checked: list.checked, total: list.total }) : t('lists:emptyList')}
              onPress={() => router.replace({ pathname: '/list/[id]', params: { id: list.id } })}
            />
          ))}
          <ListRow icon={Plus} title={t('home:create.newList')} onPress={() => router.replace('/list/edit')} />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <Option icon={SquareCheck} title={t('home:create.task')} hint={t('home:create.taskHint')} onPress={() => router.replace('/task/edit')} testID="create-task" />
          <Option icon={CalendarPlus} title={t('home:create.event')} hint={t('home:create.eventHint')} onPress={() => router.replace('/event/edit')} testID="create-event" />
          <Option icon={ListPlus} title={t('home:create.item')} hint={t('home:create.itemHint')} onPress={() => setChoosingList(true)} testID="create-item" />
        </View>
      )}
    </AppScreen>
  );
}
