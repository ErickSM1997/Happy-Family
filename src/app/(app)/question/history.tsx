import { useQuery } from '@powersync/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { ChipGroup, EmptyState, GlassCard, IllustrationCelebrate, ScreenHeader, Skeleton, Text, useTheme } from '@/design';
import { questionText } from '@/features/questions/daily';
import { AnswerBubble } from '@/features/questions/components/AnswerBubble';
import { isQuestionTheme, QUESTION_THEMES, type QuestionTheme } from '@/features/questions/themes';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { formatLongDate } from '@/lib/format';

type HistoryRow = {
  day: string;
  theme: string | null;
  texts: string | null;
  revealed_at: string | null;
  answered_1_at: string | null;
  answered_2_at: string | null;
  answer_1: string | null;
  answer_2: string | null;
  mine: string | null;
};

type Filter = QuestionTheme | 'all';

/** Todas as perguntas que vocês já responderam, da mais recente para a mais antiga, por tema. */
export default function QuestionHistory() {
  const { t, i18n } = useTranslation();
  const { space } = useTheme();
  const { data: me } = useMe();
  const couple = me?.couple;
  const [filter, setFilter] = useState<Filter>('all');
  const { data, isLoading } = useQuery<HistoryRow>(
    `select d.day, q.theme, q.texts, d.revealed_at, d.answered_1_at, d.answered_2_at, d.answer_1, d.answer_2, a.text as mine
       from daily_questions d
       left join questions q on q.id = cast(d.question_id as text)
       left join question_answers a on a.couple_id = d.couple_id and a.day = d.day and a.user_id = ?
      where d.couple_id = ?
      order by d.day desc`,
    [me?.userId ?? '', couple?.id ?? ''],
  );
  const mySlot = couple?.mySlot ?? 1;
  const partnerSlot = mySlot === 1 ? 2 : 1;
  const partner = me?.partner?.name ?? t('common:partnerFallback');
  const rows = data.filter((row) => filter === 'all' || row.theme === filter);

  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('questions:history.title')} />;
  const options = [
    { value: 'all' as const, label: t('questions:history.all') },
    ...QUESTION_THEMES.map((theme) => ({ value: theme, label: t(`questions:themes.${theme}`) })),
  ];

  return (
    <AppScreen header={header} testID="question-history-screen" scroll={false}>
      <View style={{ flex: 1, gap: space.lg }}>
        <ChipGroup
          options={options}
          value={filter}
          onChange={(value) => setFilter(value ?? 'all')}
          accessibilityLabel={t('questions:history.filter')}
        />
        {isLoading ? (
          <Skeleton height={120} />
        ) : rows.length === 0 ? (
          <EmptyState
            illustration={<IllustrationCelebrate size={140} />}
            title={t('questions:history.empty.title')}
            message={t('questions:history.empty.body')}
          />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(row) => row.day}
            contentContainerStyle={{ gap: space.lg, paddingBottom: space.xxl }}
            renderItem={({ item }) => {
              const partnerText = item.revealed_at ? (partnerSlot === 1 ? item.answer_1 : item.answer_2) : null;
              const partnerDid = Boolean(partnerSlot === 1 ? item.answered_1_at : item.answered_2_at);
              return (
                <GlassCard testID={`history-${item.day}`}>
                  <View style={{ gap: space.md }}>
                    <Text variant="footnote" tone="muted">
                      {formatLongDate(item.day, i18n.language)}
                      {isQuestionTheme(item.theme) ? ` · ${t(`questions:themes.${item.theme}`)}` : ''}
                    </Text>
                    <Text variant="headline">{questionText(item.texts, i18n.language)}</Text>
                    {item.mine ? <AnswerBubble who={t('questions:revealed.mine')} text={item.mine} slot={mySlot} /> : null}
                    {partnerText ? (
                      <AnswerBubble who={t('questions:revealed.partner', { name: partner })} text={partnerText} slot={partnerSlot} />
                    ) : (
                      <Text tone="muted">
                        {item.mine
                          ? t('questions:history.onlyMe')
                          : partnerDid
                            ? t('questions:history.onlyPartner', { name: partner })
                            : ''}
                      </Text>
                    )}
                  </View>
                </GlassCard>
              );
            }}
          />
        )}
      </View>
    </AppScreen>
  );
}
