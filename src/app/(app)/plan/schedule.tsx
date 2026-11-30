import { usePowerSync } from '@powersync/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, ScreenHeader, Text, useTheme, useToast } from '@/design';
import { DateField } from '@/features/agenda/components/DateField';
import { TimeField } from '@/features/agenda/components/TimeField';
import { useViewerTz } from '@/features/agenda/useAgenda';
import { useToday } from '@/features/home/useToday';
import { schedulePlan } from '@/features/ideas/ideas-repo';
import { AppScreen } from '@/features/shell/AppScreen';
import { useMe } from '@/features/shell/useMe';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Folha de agendar: dia e hora; o programa entra na agenda do casal. */
export default function SchedulePlan() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const toast = useToast();
  const db = usePowerSync();
  const { data: me } = useMe();
  const tz = useViewerTz();
  const today = useToday(tz);
  const params = useLocalSearchParams<{ planId?: string; ideaId?: string; coupleIdeaId?: string; title?: string }>();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('20:00');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const title = params.title ?? '';

  const save = async () => {
    if (!TIME.test(time)) {
      setError(t('ideas:scheduleSheet.timeInvalid'));
      return;
    }
    if (!me?.couple) return;
    setSaving(true);
    try {
      const base = { coupleId: me.couple.id, timezone: tz, title, date, time };
      const planId = params.planId
        ? await schedulePlan(db, { ...base, planId: params.planId })
        : params.coupleIdeaId
          ? await schedulePlan(db, { ...base, coupleIdeaId: params.coupleIdeaId })
          : await schedulePlan(db, { ...base, ideaId: Number(params.ideaId) });
      toast.show({ message: t('ideas:scheduleSheet.saved') });
      // Vindo do plano, volta para ele (já mostra o horário); vindo do catálogo, abre o plano novo.
      if (params.planId) router.back();
      else router.replace({ pathname: '/plan/[id]', params: { id: planId } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader onBack={() => router.back()} backLabel={t('common:actions.close')} title={t('ideas:scheduleSheet.title')} />} testID="plan-schedule">
      <View style={{ gap: space.lg }}>
        <Text variant="title3">{title}</Text>
        <DateField label={t('ideas:scheduleSheet.date')} value={date} onChange={setDate} today={today} minDate={today} testID="plan-date" />
        <TimeField
          label={t('ideas:scheduleSheet.time')}
          value={time}
          onChange={(value) => {
            setTime(value);
            setError(null);
          }}
          placeholder={t('ideas:scheduleSheet.timePlaceholder')}
          error={error}
          testID="plan-time"
        />
        <Button label={t('ideas:scheduleSheet.save')} onPress={save} loading={saving} testID="plan-schedule-save" />
      </View>
    </AppScreen>
  );
}
