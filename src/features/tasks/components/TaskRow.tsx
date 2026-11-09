import { router } from 'expo-router';
import { Check, Repeat, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { SwipeRow, Text, useReduceMotion, useTheme } from '@/design';
import type { People } from '@/features/agenda/useAgenda';
import type { CivilDate } from '@/lib/dates/civil';
import { haptics } from '@/lib/haptics';
import type { TaskRow as Task } from '@/lib/powersync/schema';

import { assigneeLabel, dueLabel } from '../labels';

type Props = {
  task: Task;
  people: People;
  today: CivilDate;
  onComplete: (task: Task) => void;
  onReopen: (task: Task) => void;
  onDelete: (task: Task) => void;
};

/** Uma tarefa: toque no círculo conclui (com um pulinho e vibração leve); deslizar conclui ou exclui. */
export function TaskRow({ task, people, today, onComplete, onReopen, onDelete }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radius, space } = useTheme();
  const reduceMotion = useReduceMotion();
  const [completing, setCompleting] = useState(false);
  const scale = useSharedValue(1);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const done = Boolean(task.done_at) || completing;
  const title = task.title ?? '';

  const complete = () => {
    if (task.done_at) return;
    haptics.success();
    if (reduceMotion) {
      onComplete(task);
      return;
    }
    setCompleting(true);
    scale.set(withSequence(withTiming(1.25, { duration: 120 }), withTiming(1, { duration: 140 })));
    setTimeout(() => onComplete(task), 260);
  };
  const toggle = () => (task.done_at ? onReopen(task) : complete());

  const due = task.done_at ? null : dueLabel(t, task.due_date, today, i18n.language);
  const who = task.done_at
    ? task.done_by === people.me.id
      ? t('tasks:row.doneByMe')
      : t('tasks:row.doneBy', { name: people.partner?.name ?? t('common:partnerFallback') })
    : assigneeLabel(t, task.assignee_id, people);
  const meta = [due?.text, who].filter(Boolean).join(' · ');

  return (
    <SwipeRow
      start={task.done_at ? undefined : { label: t('tasks:row.complete'), icon: Check, tone: 'accent', onTrigger: complete }}
      end={{ label: t('tasks:row.delete'), icon: Trash2, tone: 'danger', onTrigger: () => onDelete(task) }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingStart: space.xs,
          paddingEnd: space.md,
          borderRadius: radius.row,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.surfaceBorder,
        }}
      >
        <Pressable
          testID={`task-check-${task.id}`}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={t(done ? 'tasks:row.uncheckA11y' : 'tasks:row.checkA11y', { title })}
          onPress={toggle}
          style={{ width: 48, height: 56, alignItems: 'center', justifyContent: 'center' }}
        >
          <Animated.View
            style={[
              {
                width: 26,
                height: 26,
                borderRadius: 13,
                borderWidth: 2,
                alignItems: 'center',
                justifyContent: 'center',
                borderColor: done ? colors.accent : colors.textMuted,
                backgroundColor: done ? colors.accent : 'transparent',
              },
              pop,
            ]}
          >
            {done ? <Check size={16} color={colors.onAccent} strokeWidth={3} /> : null}
          </Animated.View>
        </Pressable>
        <Pressable
          testID={`task-row-${task.id}`}
          accessibilityRole="button"
          accessibilityLabel={meta ? `${title}, ${meta}` : title}
          accessibilityActions={[
            ...(task.done_at ? [] : [{ name: 'complete', label: t('tasks:row.complete') }]),
            { name: 'delete', label: t('tasks:row.delete') },
          ]}
          onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'complete' ? complete() : onDelete(task))}
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
          style={{ flex: 1, paddingVertical: space.md, gap: 2 }}
        >
          <Text
            variant="headline"
            numberOfLines={2}
            tone={done ? 'muted' : 'default'}
            style={done ? { textDecorationLine: 'line-through' } : undefined}
          >
            {title}
          </Text>
          {meta ? (
            <Text variant="subhead" tone={due?.overdue ? 'danger' : 'muted'} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </Pressable>
        {task.repeat && task.repeat !== 'none' ? (
          <View accessible accessibilityLabel={t('tasks:row.repeats')}>
            <Repeat size={18} color={colors.textMuted} />
          </View>
        ) : null}
      </View>
    </SwipeRow>
  );
}
