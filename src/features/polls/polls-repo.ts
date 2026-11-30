import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

/** Cria a enquete com as opções (sem as vazias) numa transação só; devolve o id. */
export async function createPoll(
  db: AbstractPowerSyncDatabase,
  input: { coupleId: string; question: string; options: string[] },
): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const labels = input.options.map((o) => o.trim()).filter(Boolean);
  await db.writeTransaction(async (tx) => {
    await tx.execute('insert into polls (id, couple_id, question, created_at, updated_at) values (?, ?, ?, ?, ?)', [
      id,
      input.coupleId,
      input.question.trim(),
      now,
      now,
    ]);
    for (const [position, label] of labels.entries()) {
      await tx.execute(
        'insert into poll_options (id, poll_id, couple_id, label, position, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)',
        [randomUUID(), id, input.coupleId, label, position, now, now],
      );
    }
  });
  return id;
}

/** Vota (ou troca o voto, enquanto o par não votou). Fica salvo no aparelho na hora, mesmo sem internet. */
export async function castVote(
  db: AbstractPowerSyncDatabase,
  input: { pollId: string; coupleId: string; userId: string; optionId: string },
): Promise<void> {
  const existing = await db.getOptional<{ id: string }>('select id from poll_votes where poll_id = ? and user_id = ?', [
    input.pollId,
    input.userId,
  ]);
  if (existing) {
    await db.execute('update poll_votes set option_id = ? where id = ?', [input.optionId, existing.id]);
    return;
  }
  const now = new Date().toISOString();
  await db.execute(
    'insert into poll_votes (id, poll_id, couple_id, user_id, option_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)',
    [randomUUID(), input.pollId, input.coupleId, input.userId, input.optionId, now, now],
  );
}

export async function softDeletePoll(db: AbstractPowerSyncDatabase, id: string, deleted = true): Promise<void> {
  await db.execute('update polls set deleted_at = ? where id = ?', [deleted ? new Date().toISOString() : null, id]);
}
