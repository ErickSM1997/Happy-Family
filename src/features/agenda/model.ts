import { type CivilDate, monthGrid, parseCivil } from '@/lib/dates/civil';

import { type Occurrence, occurrencesOn } from './occurrences';

export type MonthCell = {
  date: CivilDate;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  /** Tudo o que acontece no dia (a grade mostra até três pontos). */
  dots: Occurrence[];
};

export function buildMonth(
  year: number,
  month: number,
  firstWeekday: number,
  occurrences: Occurrence[],
  today: CivilDate,
  selected: CivilDate | null,
): MonthCell[] {
  return monthGrid(year, month, firstWeekday).map((date) => ({
    date,
    inMonth: parseCivil(date).month === month,
    isToday: date === today,
    isSelected: date === selected,
    dots: occurrencesOn(occurrences, date),
  }));
}
