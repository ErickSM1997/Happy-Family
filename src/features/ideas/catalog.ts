import type { IdeaCardRow } from '@/lib/powersync/schema';

export type Duration = 'short' | 'evening' | 'day';
export type Energy = 'low' | 'medium' | 'high';
export type Place = 'home' | 'talk' | 'out' | 'full_day';
export type Cost = 'free' | 'cheap' | 'splurge';

export const DURATIONS: readonly Duration[] = ['short', 'evening', 'day'];
export const ENERGIES: readonly Energy[] = ['low', 'medium', 'high'];
export const PLACES: readonly Place[] = ['home', 'talk', 'out', 'full_day'];

export type IdeaFilters = { duration?: Duration[]; energy?: Energy[]; place?: Place[] };

/** Cada filtro vazio deixa passar tudo; filtros diferentes se somam. */
export function filterIdeas<T extends Pick<IdeaCardRow, 'duration' | 'energy' | 'place'>>(cards: T[], filters: IdeaFilters): T[] {
  const ok = (list: string[] | undefined, value: string | null) => !list || list.length === 0 || (value !== null && list.includes(value));
  return cards.filter((c) => ok(filters.duration, c.duration) && ok(filters.energy, c.energy) && ok(filters.place, c.place));
}

/** Cartões que eu ainda não curti nem dispensei, na ordem do catálogo. */
export function deck<T extends Pick<IdeaCardRow, 'id'>>(cards: T[], mySwipes: { idea_id: number | null }[]): T[] {
  const seen = new Set(mySwipes.map((s) => String(s.idea_id)));
  return cards.filter((c) => !seen.has(String(c.id)));
}

export type IdeaContent = { title: string; why: string; how: string };

/** Título, por que funciona e como fazer, no idioma do app (com o pt-BR de reserva). */
export function ideaContent(card: Pick<IdeaCardRow, 'content'>, language: string): IdeaContent {
  try {
    const parsed = JSON.parse(card.content ?? '') as Record<string, Partial<IdeaContent>>;
    const content = parsed[language] ?? parsed['pt-BR'] ?? {};
    return { title: content.title ?? '', why: content.why ?? '', how: content.how ?? '' };
  } catch {
    return { title: '', why: '', how: '' };
  }
}
