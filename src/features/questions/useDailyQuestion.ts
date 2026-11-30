import { useQuery } from '@powersync/react';
import { useTranslation } from 'react-i18next';

import { useToday } from '@/features/home/useToday';
import { useMe } from '@/features/shell/useMe';
import type { CivilDate } from '@/lib/dates/civil';
import type { DailyQuestionRow, QuestionAnswerRow, QuestionRow } from '@/lib/powersync/schema';

import {
  partnerAnswer,
  partnerAnswered,
  questionForDay,
  questionState,
  questionStreak,
  questionText,
  type QuestionState,
  type Slot,
} from './daily';
import { isQuestionTheme, type QuestionTheme } from './themes';

export type DailyQuestion = {
  /** `needsSync`: o app ainda não tem o catálogo ou o primeiro dia do casal (nunca conectou). */
  status: 'loading' | 'needsSync' | 'ready';
  coupleId: string;
  userId: string;
  mySlot: Slot;
  partnerName: string | null;
  hasPartner: boolean;
  today: CivilDate;
  question: { id: number; theme: QuestionTheme; text: string } | null;
  mine: { text: string } | null;
  state: QuestionState;
  partnerAnswered: boolean;
  partnerText: string | null;
  revealedAt: string | null;
  streak: { current: number; record: number };
};

/** A pergunta de hoje do casal (no fuso do casal), a minha resposta, a do par quando liberada e a sequência. */
export function useDailyQuestion(): DailyQuestion {
  const { i18n } = useTranslation();
  const { data } = useMe();
  const couple = data?.couple ?? null;
  const coupleId = couple?.id ?? '';
  const userId = data?.userId ?? '';
  const today = useToday(couple?.timezone ?? 'America/Sao_Paulo');

  const count = useQuery<{ n: number }>('select count(*) as n from questions');
  const total = Number(count.data[0]?.n ?? 0);
  const questionId = couple?.createdOn && total > 0 ? questionForDay(couple.createdOn, today, total) : null;
  const question = useQuery<QuestionRow>('select * from questions where id = ?', [String(questionId ?? '')]);
  const mine = useQuery<QuestionAnswerRow>('select * from question_answers where couple_id = ? and user_id = ? and day = ?', [
    coupleId,
    userId,
    today,
  ]);
  const row = useQuery<DailyQuestionRow>('select * from daily_questions where couple_id = ? and day = ?', [coupleId, today]);
  const days = useQuery<{ day: string; revealed_at: string | null }>('select day, revealed_at from daily_questions where couple_id = ?', [
    coupleId,
  ]);

  const mySlot: Slot = couple?.mySlot ?? 1;
  const daily = row.data[0] ?? null;
  const answer = mine.data[0] ?? null;
  const questionRow = question.data[0];
  const loading = count.isLoading || question.isLoading || mine.isLoading || row.isLoading;
  const status: DailyQuestion['status'] = loading ? 'loading' : questionId && questionRow ? 'ready' : 'needsSync';

  return {
    status,
    coupleId,
    userId,
    mySlot,
    partnerName: data?.partner?.name ?? null,
    hasPartner: Boolean(data?.partner),
    today,
    question:
      questionId && questionRow
        ? {
            id: questionId,
            theme: isQuestionTheme(questionRow.theme) ? questionRow.theme : 'daily',
            text: questionText(questionRow.texts, i18n.language),
          }
        : null,
    mine: answer ? { text: answer.text ?? '' } : null,
    state: questionState(answer, daily),
    partnerAnswered: partnerAnswered(daily, mySlot),
    partnerText: partnerAnswer(daily, mySlot),
    revealedAt: daily?.revealed_at ?? null,
    streak: questionStreak(
      days.data.map((d) => ({ day: d.day, revealed: Boolean(d.revealed_at) })),
      today,
    ),
  };
}
