import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Segmented, Text, useTheme } from '@/design';
import { type People, usePeople, useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { AppScreen } from '@/features/shell/AppScreen';
import { LoadingScreen } from '@/features/shell/LoadingScreen';
import { TAB_BAR_SPACE } from '@/features/shell/modules';
import { useMe } from '@/features/shell/useMe';
import { ListsPane } from '@/features/lists/components/ListsPane';
import { setTodoSegment, useTodoSegment } from '@/features/shell/todo-segment';
import { TasksPane } from '@/features/tasks/components/TasksPane';

export default function TodoTab() {
  const { data, bootstrap } = useMe();
  const people = usePeople();
  if (!data?.couple || !people) return <LoadingScreen error={bootstrap.isError} onRetry={() => bootstrap.refetch()} retrying={bootstrap.isFetching} />;
  return <Todo people={people} />;
}

function Todo({ people }: { people: People }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const today = useToday(useViewerTz());
  const segment = useTodoSegment();
  return (
    <AppScreen partnerLight={Boolean(people.partner)} mySlot={people.me.slot} bottomInset={TAB_BAR_SPACE} testID="todo">
      <View style={{ gap: space.xl }}>
        <Text variant="title1" accessibilityRole="header">
          {t('tasks:title')}
        </Text>
        <Segmented
          accessibilityLabel={t('tasks:segments.label')}
          options={[
            { value: 'tasks', label: t('tasks:segments.tasks') },
            { value: 'lists', label: t('tasks:segments.lists') },
          ]}
          value={segment}
          onChange={setTodoSegment}
        />
        {segment === 'tasks' ? <TasksPane people={people} today={today} /> : <ListsPane />}
      </View>
    </AppScreen>
  );
}
