import { usePowerSync } from '@powersync/react';
import { router } from 'expo-router';
import { History, Pencil, Send, UserPlus } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Confetti, GlassCard, ScreenHeader, Skeleton, Text, TextField, useTheme, useToast } from '@/design';
import { saveAnswer } from '@/features/questions/answers-repo';
import { AnswerBubble } from '@/features/questions/components/AnswerBubble';
import { StreakFlame } from '@/features/questions/components/StreakFlame';
import { THEME_ICONS } from '@/features/questions/themes';
import { useDailyQuestion } from '@/features/questions/useDailyQuestion';
import { AppScreen } from '@/features/shell/AppScreen';

/** Recém-revelada (há menos de uma hora): vale o confete. */
const FRESH_REVEAL_MS = 60 * 60 * 1000;

export default function QuestionToday() {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const q = useDailyQuestion();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [burst, setBurst] = useState(0);
  const celebrated = useRef<string | null>(null);
  const partner = q.partnerName ?? t('common:partnerFallback');

  useEffect(() => {
    if (!q.revealedAt || celebrated.current === q.revealedAt) return;
    celebrated.current = q.revealedAt;
    if (Date.now() - Date.parse(q.revealedAt) >= FRESH_REVEAL_MS) return;
    // Um instante depois de as respostas aparecerem.
    const id = setTimeout(() => setBurst((b) => b + 1), 250);
    return () => clearTimeout(id);
  }, [q.revealedAt]);

  const header = <ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('questions:title')} />;

  if (q.status !== 'ready' || !q.question) {
    return (
      <AppScreen header={header} testID="question-screen">
        {q.status === 'loading' ? <Skeleton height={180} /> : <Text tone="muted">{t('questions:needsSync')}</Text>}
      </AppScreen>
    );
  }

  const question = q.question;
  const ThemeIcon = THEME_ICONS[question.theme];
  const writing = q.hasPartner && (q.state === 'answer' || editing);

  const submit = async () => {
    const text = draft.trim();
    if (!text) return;
    setSaving(true);
    try {
      await saveAnswer(db, { coupleId: q.coupleId, userId: q.userId, day: q.today, questionId: question.id, text });
      setEditing(false);
      setDraft('');
      toast.show({ message: t('questions:answer.saved') });
    } catch {
      toast.show({ message: t('questions:answer.error') });
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    setDraft(q.mine?.text ?? '');
    setEditing(true);
  };

  return (
    <AppScreen header={header} testID="question-screen">
      <View style={{ gap: space.xl }}>
        <GlassCard testID="question-card">
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <ThemeIcon size={18} color={colors.accentInk} aria-hidden />
              <Text variant="footnote" tone="accent">
                {t(`questions:themes.${question.theme}`)}
              </Text>
            </View>
            <Text variant="title2" testID="question-text">
              {question.text}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} testID="question-streak">
              <StreakFlame active={q.streak.current > 0} />
              <Text variant="subhead" style={{ flex: 1 }}>
                {q.streak.current > 0 ? t('questions:streak.current', { count: q.streak.current }) : t('questions:streak.none')}
              </Text>
              {q.streak.record > 0 ? (
                <Text variant="footnote" tone="muted">
                  {t('questions:streak.record', { count: q.streak.record })}
                </Text>
              ) : null}
            </View>
          </View>
        </GlassCard>

        {!q.hasPartner ? (
          <GlassCard testID="question-solo">
            <View style={{ gap: space.md }}>
              <Text variant="title3">{t('questions:solo.title')}</Text>
              <Text tone="muted">{t('questions:solo.body')}</Text>
              <Button label={t('questions:solo.cta')} icon={UserPlus} onPress={() => router.push('/invite')} />
            </View>
          </GlassCard>
        ) : writing ? (
          <View style={{ gap: space.md }}>
            {q.state === 'answer' && q.partnerAnswered ? (
              <Text tone="accent" testID="question-partner-answered">
                {t('questions:card.partnerAnswered', { name: partner })}
              </Text>
            ) : null}
            <TextField
              label={t('questions:answer.label')}
              placeholder={t('questions:answer.placeholder')}
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={1000}
              testID="question-input"
            />
            <Button
              label={editing ? t('questions:answer.save') : t('questions:answer.send')}
              icon={Send}
              onPress={submit}
              loading={saving}
              disabled={!draft.trim()}
              testID="question-send"
            />
            {editing ? <Button variant="ghost" label={t('questions:answer.cancel')} onPress={() => setEditing(false)} /> : null}
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            <AnswerBubble who={t('questions:revealed.mine')} text={q.mine?.text ?? ''} slot={q.mySlot} testID="question-mine" />
            {q.state === 'revealed' && q.partnerText !== null ? (
              <AnswerBubble
                who={t('questions:revealed.partner', { name: partner })}
                text={q.partnerText}
                slot={q.mySlot === 1 ? 2 : 1}
                testID="question-partner"
              />
            ) : (
              <GlassCard>
                <View style={{ gap: space.xs }}>
                  <Text variant="headline">{t('questions:card.waiting', { name: partner })}</Text>
                  <Text tone="muted">{t('questions:waiting.body', { name: partner })}</Text>
                </View>
              </GlassCard>
            )}
            <Button variant="secondary" icon={Pencil} label={t('questions:answer.edit')} onPress={startEditing} testID="question-edit" />
          </View>
        )}

        <Button
          variant="ghost"
          icon={History}
          label={t('questions:history.open')}
          onPress={() => router.push('/question/history')}
          testID="question-history"
        />
      </View>
      <Confetti burst={burst} />
    </AppScreen>
  );
}
