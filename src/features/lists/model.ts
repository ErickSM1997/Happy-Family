// Regras das listas que o app calcula sozinho.
import type { ListItemRow } from '@/lib/powersync/schema';

export type ListKind = 'grocery' | 'watch' | 'places' | 'recipes' | 'custom';
export const LIST_KINDS: readonly ListKind[] = ['grocery', 'watch', 'places', 'recipes', 'custom'];

/** Ícone padrão de cada tipo (a pessoa pode trocar). */
export const KIND_ICON: Record<ListKind, string> = {
  grocery: 'cart',
  watch: 'clapperboard',
  places: 'pin',
  recipes: 'pot',
  custom: 'list',
};

/** Ícones que dá para escolher (chaves gravadas no banco). */
export const LIST_ICON_KEYS = [
  'cart',
  'clapperboard',
  'pin',
  'pot',
  'list',
  'gift',
  'heart',
  'plane',
  'book',
  'music',
  'home',
  'paw',
  'sparkles',
  'star',
] as const;
export type ListIconKey = (typeof LIST_ICON_KEYS)[number];

const byPosition = (a: ListItemRow, b: ListItemRow) =>
  (a.position ?? 0) - (b.position ?? 0) || (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id);

/** Ordem da lista (arrasto); com "marcados no fim", os marcados descem mantendo a ordem entre eles. */
export function sortItems(items: ListItemRow[], checkedToEnd: boolean): ListItemRow[] {
  const sorted = items.filter((i) => !i.deleted_at).sort(byPosition);
  if (!checkedToEnd) return sorted;
  return [...sorted.filter((i) => !i.checked_at), ...sorted.filter((i) => i.checked_at)];
}

/** Posição entre dois vizinhos (posições fracionárias: mover um item não renumera a lista). */
export function positionBetween(before?: number, after?: number): number {
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return (after as number) - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

/** Nova posição para levar o item `id` ao índice `toIndex` da lista já ordenada. */
export function positionForMove(sorted: ListItemRow[], id: string, toIndex: number): number {
  const others = sorted.filter((i) => i.id !== id);
  const before = others[toIndex - 1]?.position ?? undefined;
  const after = others[toIndex]?.position ?? undefined;
  return positionBetween(before ?? undefined, after ?? undefined);
}
