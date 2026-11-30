import type { AbstractPowerSyncDatabase } from '@powersync/common';

export const KNOW_FIELDS = [
  'clothing_size',
  'shoe_size',
  'ring_size',
  'coffee_order',
  'favorite_foods',
  'food_restrictions',
  'flowers',
  'dislikes',
  'notes',
] as const;
export type KnowField = (typeof KNOW_FIELDS)[number];

/** Grava o "o que saber sobre mim": um cartão por pessoa (id = a própria pessoa). Vazio vira nulo. */
export async function saveKnowCard(
  db: AbstractPowerSyncDatabase,
  input: { coupleId: string; userId: string; fields: Partial<Record<KnowField, string>> },
): Promise<void> {
  const now = new Date().toISOString();
  const keys = KNOW_FIELDS.filter((k) => input.fields[k] !== undefined);
  await db.writeTransaction(async (tx) => {
    await tx.execute('insert or ignore into know_cards (id, couple_id, user_id, created_at, updated_at) values (?, ?, ?, ?, ?)', [
      input.userId,
      input.coupleId,
      input.userId,
      now,
      now,
    ]);
    if (keys.length === 0) return;
    const values = keys.map((k) => input.fields[k]?.trim() || null);
    await tx.execute(`update know_cards set ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? where id = ?`, [...values, now, input.userId]);
  });
}
