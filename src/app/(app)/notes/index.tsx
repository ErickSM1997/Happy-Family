import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { Plus, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, EmptyState, GlassCard, IconButton, IllustrationInvite, IllustrationRitual, ScreenHeader, Skeleton, Text, useTheme, useToast } from '@/design';
import { softDeleteNote } from '@/features/notes/notes-repo';
import { useNotes } from '@/features/notes/useNotes';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { formatDayMonth } from '@/lib/format';

/** Recados do casal: um mural com o que cada um deixou para o outro. */
export default function Notes() {
  const { t, i18n } = useTranslation();
  const { colors, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const { data, isLoading } = useNotes();
  const partner = me?.partner?.name ?? t('common:partnerFallback');
  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('notes:title')} />;

  if (me && !me.partner) {
    return (
      <AppScreen header={header} testID="notes-screen">
        <EmptyState
          illustration={<IllustrationInvite size={150} />}
          title={t('notes:solo.title')}
          message={t('notes:solo.body')}
          actionLabel={t('notes:solo.cta')}
          onAction={() => router.push('/invite')}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen header={header} testID="notes-screen">
      <View style={{ gap: space.xl }}>
        <Button label={t('notes:new')} icon={Plus} onPress={() => router.push('/note/new')} testID="notes-new" />
        {isLoading ? (
          <Skeleton height={120} />
        ) : data.length === 0 ? (
          <EmptyState illustration={<IllustrationRitual size={150} />} title={t('notes:empty.title')} message={t('notes:empty.body', { name: partner })} />
        ) : (
          data.map((note) => {
            const mine = note.created_by === me?.userId;
            const slot = mine ? (me?.couple?.mySlot ?? 1) : (me?.partner?.slot ?? 2);
            return (
              <GlassCard key={note.id} testID={`note-${note.id}`}>
                <View style={{ gap: space.sm, borderStartWidth: 3, borderStartColor: slot === 1 ? colors.person1 : colors.person2, paddingStart: space.md }}>
                  <Text>{note.text}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text variant="footnote" tone="muted">
                      {`${mine ? t('notes:fromMe') : partner} · ${note.created_at ? formatDayMonth(note.created_at, i18n.language) : ''}`}
                    </Text>
                    {mine ? (
                      <IconButton
                        icon={Trash2}
                        accessibilityLabel={t('notes:delete')}
                        onPress={async () => {
                          await softDeleteNote(db, note.id);
                          toast.show({ message: t('notes:deleted'), actionLabel: t('common:actions.undo'), onAction: () => softDeleteNote(db, note.id, false) });
                        }}
                      />
                    ) : null}
                  </View>
                </View>
              </GlassCard>
            );
          })
        )}
      </View>
    </AppScreen>
  );
}
