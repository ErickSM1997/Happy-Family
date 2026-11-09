import { router } from 'expo-router';
import { Check, GripVertical, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useReorderableDrag } from 'react-native-reorderable-list';

import { SwipeRow, Text, useTheme } from '@/design';
import type { People } from '@/features/agenda/useAgenda';
import type { ListItemRow as Item } from '@/lib/powersync/schema';

type Props = {
  item: Item;
  people: People;
  onToggle: (item: Item) => void;
  onDelete: (item: Item) => void;
  onMove: (item: Item, delta: -1 | 1) => void;
};

/** Item da lista: marcar de qualquer celular, segurar a alça e arrastar, deslizar para excluir. */
export function ListItemRow({ item, people, onToggle, onDelete, onMove }: Props) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const drag = useReorderableDrag();
  const checked = Boolean(item.checked_at);
  const title = item.title ?? '';
  const meta = [item.quantity, item.note].filter(Boolean).join(' · ');
  const byMe = item.created_by === people.me.id;
  const authorSlot = byMe ? people.me.slot : people.partner?.slot;
  const authorColor = authorSlot === 1 ? colors.person1 : authorSlot === 2 ? colors.person2 : colors.textMuted;
  const author = byMe ? t('lists:item.addedByMe') : t('lists:item.addedBy', { name: people.partner?.name ?? t('common:partnerFallback') });

  return (
    <View style={{ paddingVertical: space.xs }}>
      <SwipeRow end={{ label: t('lists:item.remove'), icon: Trash2, tone: 'danger', onTrigger: () => onDelete(item) }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingStart: space.xs,
            borderRadius: radius.row,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.surfaceBorder,
          }}
        >
          <Pressable
            testID={`item-check-${item.id}`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={t(checked ? 'lists:item.uncheck' : 'lists:item.check', { title })}
            onPress={() => onToggle(item)}
            style={{ width: 48, height: 56, alignItems: 'center', justifyContent: 'center' }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 8,
                borderWidth: 2,
                alignItems: 'center',
                justifyContent: 'center',
                borderColor: checked ? colors.accent : colors.textMuted,
                backgroundColor: checked ? colors.accent : 'transparent',
              }}
            >
              {checked ? <Check size={15} color={colors.onAccent} strokeWidth={3} /> : null}
            </View>
          </Pressable>
          <Pressable
            testID={`item-row-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={[title, meta, author].filter(Boolean).join(', ')}
            accessibilityActions={[
              { name: 'moveUp', label: t('lists:item.moveUp') },
              { name: 'moveDown', label: t('lists:item.moveDown') },
              { name: 'delete', label: t('lists:item.remove') },
            ]}
            onAccessibilityAction={(e) => {
              const action = e.nativeEvent.actionName;
              if (action === 'moveUp') onMove(item, -1);
              else if (action === 'moveDown') onMove(item, 1);
              else onDelete(item);
            }}
            onPress={() => router.push({ pathname: '/list/item', params: { id: item.id } })}
            onLongPress={drag}
            style={{ flex: 1, paddingVertical: space.md, gap: 2 }}
          >
            <Text
              variant="body"
              numberOfLines={2}
              tone={checked ? 'muted' : 'default'}
              style={checked ? { textDecorationLine: 'line-through' } : undefined}
            >
              {title}
            </Text>
            {meta ? (
              <Text variant="footnote" tone="muted" numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
          </Pressable>
          <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: authorColor, marginHorizontal: space.sm }} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('lists:item.drag')}
            onLongPress={drag}
            delayLongPress={150}
            style={{ width: 44, height: 56, alignItems: 'center', justifyContent: 'center' }}
          >
            <GripVertical size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      </SwipeRow>
    </View>
  );
}
