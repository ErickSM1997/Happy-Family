import { router } from 'expo-router';
import { MessageCircleHeart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { GlassCard, Text, useTheme } from '@/design';
import { useMe } from '@/features/shell/useMe';

import { useLastPartnerNote } from './useNotes';

/** No Início: o último recado que o par deixou (toca para ver todos). */
export function LastNoteCard() {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const { data: me } = useMe();
  const note = useLastPartnerNote();
  if (!note) return null;
  const title = t('notes:home.title', { name: me?.partner?.name ?? t('common:partnerFallback') });
  return (
    <Pressable onPress={() => router.push('/notes')} accessibilityRole="button" accessibilityLabel={`${title}: ${note.text}`} accessibilityHint={t('notes:home.all')} testID="home-last-note">
      <GlassCard>
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <MessageCircleHeart size={18} color={colors.accentInk} aria-hidden />
            <Text variant="footnote" tone="accent">
              {title}
            </Text>
          </View>
          <Text numberOfLines={4}>{note.text}</Text>
        </View>
      </GlassCard>
    </Pressable>
  );
}
