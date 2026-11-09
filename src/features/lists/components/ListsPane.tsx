import { useStatus } from '@powersync/react';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, EmptyState, ErrorState, IllustrationLists, Skeleton, Text, useTheme } from '@/design';

import { listIcon } from '../icons';
import { useLists } from '../useLists';

/** Grade das listas do casal: ícone, nome e quantos itens já foram marcados. */
export function ListsPane() {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const status = useStatus();
  const { data, isLoading, error, refresh } = useLists();
  const newList = () => router.push('/list/edit');

  if (error) {
    return <ErrorState title={t('lists:error.title')} message={t('lists:error.body')} retryLabel={t('common:actions.retry')} onRetry={() => refresh?.()} />;
  }
  if (isLoading || (!status.hasSynced && data.length === 0)) {
    return (
      <View style={{ flexDirection: 'row', gap: space.md }} accessibilityLabel={t('common:loading')}>
        <Skeleton height={120} radius={24} style={{ flex: 1 }} />
        <Skeleton height={120} radius={24} style={{ flex: 1 }} />
      </View>
    );
  }
  if (data.length === 0) {
    return (
      <EmptyState
        illustration={<IllustrationLists size={150} />}
        title={t('lists:empty.title')}
        message={t('lists:empty.body')}
        actionLabel={t('lists:empty.action')}
        onAction={newList}
      />
    );
  }

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {data.map((list) => {
          const Icon = listIcon(list.icon);
          const count = list.total > 0 ? t('lists:count', { checked: list.checked, total: list.total }) : t('lists:emptyList');
          return (
            <Pressable
              key={list.id}
              testID={`list-card-${list.id}`}
              accessibilityRole="button"
              accessibilityLabel={t('lists:open', { name: list.name ?? '', count })}
              onPress={() => router.push({ pathname: '/list/[id]', params: { id: list.id } })}
              style={({ pressed }) => ({
                flexBasis: '46%',
                flexGrow: 1,
                minHeight: 124,
                gap: space.sm,
                padding: space.lg,
                borderRadius: radius.card,
                backgroundColor: pressed ? colors.glassHighlight : colors.surface,
                borderWidth: 1,
                borderColor: colors.surfaceBorder,
              })}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.glass,
                  borderWidth: 1,
                  borderColor: colors.glassBorder,
                }}
              >
                <Icon size={20} color={colors.accentInk} />
              </View>
              <Text variant="headline" numberOfLines={2}>
                {list.name}
              </Text>
              <Text variant="footnote" tone="muted">
                {count}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button label={t('lists:new')} icon={Plus} variant="secondary" onPress={newList} testID="lists-new" />
    </View>
  );
}
