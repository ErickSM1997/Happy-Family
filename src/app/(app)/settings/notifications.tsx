import { usePowerSync, useQuery } from '@powersync/react';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Checkbox, GlassCard, ScreenHeader, Skeleton, Text, useTheme } from '@/design';
import { TimeField } from '@/features/agenda/components/TimeField';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';
import { type PushStatus, pushPermission, registerForPush } from '@/lib/notifications/register';
import type { NotificationPrefsRow } from '@/lib/powersync/schema';

const TYPES = ['task_assigned', 'task_completed', 'task_nudge', 'event_reminder', 'important_date', 'milestone'] as const;
const CONNECTION_TYPES = ['question_answered', 'poll_created', 'poll_closed', 'idea_match', 'plan_scheduled', 'note_new'] as const;
type PrefKey = (typeof TYPES)[number] | (typeof CONNECTION_TYPES)[number] | 'daily_question' | 'all_enabled';
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function NotificationSettings() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const db = usePowerSync();
  const { data: me } = useMe();
  const prefs = useQuery<NotificationPrefsRow>('select * from notification_prefs where id = ?', [me?.userId ?? '']);
  const [status, setStatus] = useState<PushStatus | null>(null);
  const row = prefs.data[0];
  const [questionTime, setQuestionTime] = useState<string | null>(null);
  const shownTime = questionTime ?? (row?.question_time ?? '20:00').slice(0, 5);

  useEffect(() => {
    pushPermission().then(setStatus).catch(() => setStatus('unavailable'));
  }, []);

  const set = (key: PrefKey, on: boolean) => {
    if (row) db.execute(`update notification_prefs set ${key} = ? where id = ?`, [on ? 1 : 0, row.id]).catch(() => undefined);
  };
  const changeQuestionTime = (value: string) => {
    setQuestionTime(value);
    if (row && TIME.test(value)) db.execute('update notification_prefs set question_time = ? where id = ?', [value, row.id]).catch(() => undefined);
  };
  const enable = async () => setStatus(await registerForPush(t('notifications:channel')));

  return (
    <AppScreen
      header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.back')} title={t('notifications:settings.title')} />}
      testID="notification-settings"
    >
      <View style={{ gap: space.xl }}>
        <GlassCard>
          <View style={{ gap: space.md }}>
            {status === 'unavailable' ? <Text tone="muted">{t('notifications:settings.web')}</Text> : null}
            {status === 'granted' ? <Text>{t('notifications:settings.deviceOn')}</Text> : null}
            {status === 'denied' ? (
              <>
                <Text>{t('notifications:settings.deviceOff')}</Text>
                <Button variant="secondary" label={t('notifications:settings.openSettings')} onPress={() => Linking.openSettings()} />
              </>
            ) : null}
            {status === 'undetermined' ? (
              <>
                <Text>{t('notifications:settings.deviceAsk')}</Text>
                <Button label={t('notifications:settings.enable')} onPress={enable} testID="notifications-enable" />
              </>
            ) : null}
            {status === null ? <Skeleton height={20} width="60%" /> : null}
          </View>
        </GlassCard>

        {row ? (
          <View style={{ gap: space.lg }}>
            <View style={{ gap: space.xs }}>
              <Checkbox
                checked={row.all_enabled !== 0}
                onChange={(on) => set('all_enabled', on)}
                label={t('notifications:settings.all')}
                testID="pref-all"
              />
              <Text variant="footnote" tone="muted">
                {t('notifications:settings.allHint')}
              </Text>
            </View>
            <Text variant="headline">{t('notifications:settings.typesTitle')}</Text>
            {TYPES.map((key) => (
              <Checkbox
                key={key}
                checked={row[key] !== 0}
                onChange={(on) => set(key, on)}
                label={t(`notifications:settings.types.${key}`)}
                disabled={row.all_enabled === 0}
                testID={`pref-${key}`}
              />
            ))}
            <Text variant="headline">{t('notifications:settings.connectionTitle')}</Text>
            <Checkbox
              checked={row.daily_question !== 0}
              onChange={(on) => set('daily_question', on)}
              label={t('notifications:settings.types.daily_question')}
              disabled={row.all_enabled === 0}
              testID="pref-daily_question"
            />
            <TimeField
              label={t('notifications:settings.questionTime')}
              value={shownTime}
              onChange={changeQuestionTime}
              placeholder="20:00"
              error={shownTime.length === 5 && !TIME.test(shownTime) ? t('notifications:settings.questionTimeInvalid') : null}
              testID="pref-question-time"
            />
            {CONNECTION_TYPES.map((key) => (
              <Checkbox
                key={key}
                checked={row[key] !== 0}
                onChange={(on) => set(key, on)}
                label={t(`notifications:settings.types.${key}`)}
                disabled={row.all_enabled === 0}
                testID={`pref-${key}`}
              />
            ))}
          </View>
        ) : (
          <Skeleton height={240} radius={24} />
        )}
      </View>
    </AppScreen>
  );
}
