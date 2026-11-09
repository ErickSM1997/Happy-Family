// Dia escolhido na Agenda (o "+" da aba cria o evento nesse dia).
import type { CivilDate } from '@/lib/dates/civil';

let selected: CivilDate | null = null;

export function setCalendarDay(day: CivilDate | null) {
  selected = day;
}

export function getCalendarDay(): CivilDate | null {
  return selected;
}
