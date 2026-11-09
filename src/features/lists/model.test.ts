import type { ListItemRow } from '@/lib/powersync/schema';

import { positionBetween, positionForMove, sortItems } from './model';

function item(id: string, position: number, checked = false): ListItemRow {
  return {
    id,
    couple_id: 'c1',
    created_by: 'a',
    created_at: `2026-11-0${Math.min(9, Math.max(1, Math.round(position)))}T00:00:00Z`,
    updated_at: null,
    deleted_at: null,
    list_id: 'l1',
    title: id,
    quantity: null,
    note: null,
    position,
    checked_at: checked ? '2026-11-08T00:00:00Z' : null,
    checked_by: checked ? 'b' : null,
  };
}
const ids = (list: ListItemRow[]) => list.map((i) => i.id);

const items = [item('leite', 3, true), item('café', 1), item('pão', 2, true), item('ovos', 4)];

test('sortItems: na ordem da lista, marcados no fim quando a opção está ligada', () => {
  expect(ids(sortItems(items, false))).toEqual(['café', 'pão', 'leite', 'ovos']);
  expect(ids(sortItems(items, true))).toEqual(['café', 'ovos', 'pão', 'leite']);
});

test('sortItems: empate de posição desempata por quem entrou primeiro', () => {
  const tie = [item('b', 2), { ...item('a', 2), created_at: '2026-11-01T00:00:00Z' }];
  expect(ids(sortItems(tie, false))).toEqual(['a', 'b']);
});

test('positionBetween: início, meio, fim e lista vazia', () => {
  expect(positionBetween(undefined, 1)).toBe(0);
  expect(positionBetween(1, 2)).toBe(1.5);
  expect(positionBetween(4, undefined)).toBe(5);
  expect(positionBetween(undefined, undefined)).toBe(1);
});

test('positionForMove: para cima e para baixo', () => {
  const sorted = sortItems(items, false); // café 1, pão 2, leite 3, ovos 4
  expect(positionForMove(sorted, 'ovos', 0)).toBe(0); // antes do café
  expect(positionForMove(sorted, 'café', 2)).toBe(3.5); // entre leite e ovos
  expect(positionForMove(sorted, 'pão', 3)).toBe(5); // depois do último
  expect(positionForMove(sorted, 'leite', 1)).toBe(1.5); // entre café e pão
});
