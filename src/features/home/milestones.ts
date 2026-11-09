import { dayNumberTogether } from '@/features/couple/days';
import { addYearsClamped, type CivilDate, parseCivil } from '@/lib/dates/civil';

export type Milestone = { kind: 'days' | 'years'; value: number };

const isRoundDay = (day: number) => day === 100 || day === 500 || (day >= 1000 && day % 1000 === 0);

/** Data redonda do casal hoje: aniversário em anos (prioridade) ou dia 100, 500, 1000, 2000… */
export function milestoneOn(startedOn: CivilDate, today: CivilDate): Milestone | null {
  const years = parseCivil(today).year - parseCivil(startedOn).year;
  if (years >= 1 && addYearsClamped(startedOn, years) === today) return { kind: 'years', value: years };
  const day = dayNumberTogether(startedOn, today);
  return isRoundDay(day) ? { kind: 'days', value: day } : null;
}
