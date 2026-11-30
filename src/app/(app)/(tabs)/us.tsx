import { router } from 'expo-router';
import { BookHeart, Info, MessageCircleHeart, Sparkles, Vote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GlassCard, ListRow, Text, useTheme } from '@/design';
import { QuestionCard } from '@/features/questions/components/QuestionCard';
import { useDailyQuestion } from '@/features/questions/useDailyQuestion';
import { AppScreen } from '@/features/shell/AppScreen';
import { TAB_BAR_SPACE } from '@/features/shell/modules';
import { useMe } from '@/features/shell/useMe';

const ROWS = [
  { key: 'polls', icon: Vote, href: '/polls' },
  { key: 'ideas', icon: Sparkles, href: '/ideas' },
  { key: 'notes', icon: MessageCircleHeart, href: '/notes' },
  { key: 'stories', icon: BookHeart, href: '/stories' },
  { key: 'know', icon: Info, href: '/know' },
] as const;

/** Aba Nós: a pergunta do dia e os módulos de conexão do casal. */
export default function Us() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const { data } = useMe();
  const question = useDailyQuestion();

  return (
    <AppScreen partnerLight={Boolean(data?.partner)} mySlot={data?.couple?.mySlot ?? 1} bottomInset={TAB_BAR_SPACE} testID="us-tab">
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text variant="title1">{t('us:title')}</Text>
          <Text tone="muted">{t('us:subtitle')}</Text>
        </View>
        <QuestionCard q={question} />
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
    </AppScreen>
  );
}
