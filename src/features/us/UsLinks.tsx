import { router } from 'expo-router';
import { BookHeart, Info, MessageCircleHeart, Sparkles, Vote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GlassCard, ListRow, Text, useTheme } from '@/design';

const ROWS = [
  { key: 'polls', icon: Vote, href: '/polls' },
  { key: 'ideas', icon: Sparkles, href: '/ideas' },
  { key: 'notes', icon: MessageCircleHeart, href: '/notes' },
  { key: 'stories', icon: BookHeart, href: '/stories' },
  { key: 'know', icon: Info, href: '/know' },
] as const;

/** Seção "Nós" (dentro de Mais): os módulos de conexão do casal. */
export function UsLinks() {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }} testID="us-section">
      <Text variant="headline">{t('us:title')}</Text>
      <GlassCard padding={space.lg}>
        <View>
          {ROWS.map((row) => (
            <ListRow
              key={row.key}
              icon={row.icon}
              title={t(`us:${row.key}.title`)}
              subtitle={t(`us:${row.key}.hint`)}
              onPress={() => router.push(row.href)}
              testID={`us-${row.key}`}
            />
          ))}
        </View>
      </GlassCard>
    </View>
  );
}
