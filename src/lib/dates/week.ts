import { getCalendars } from 'expo-localization';

/** Primeiro dia da semana da região do aparelho: 0 = domingo, 1 = segunda… (padrão: domingo). */
export function firstWeekday(): number {
  try {
    const value = getCalendars()[0]?.firstWeekday;
    // expo-localization: 1 = domingo … 7 = sábado.
    return typeof value === 'number' && value >= 1 && value <= 7 ? value - 1 : 0;
  } catch {
    return 0;
  }
}
