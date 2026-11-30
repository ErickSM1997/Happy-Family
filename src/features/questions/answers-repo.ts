import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { randomUUID } from 'expo-crypto';

import type { CivilDate } from '@/lib/dates/civil';

export type AnswerInput = { coupleId: string; userId: string; day: CivilDate; questionId: number; text: string };

/**
 * Grava a minha resposta do dia: a primeira vez cria a linha; depois, só troca o texto (o servidor
 * aceita mudar apenas o texto, e mudar depois de revelado também vale).
 */
export async function saveAnswer(db: AbstractPowerSyncDatabase, input: AnswerInput): Promise<void> {
  const text = input.text.trim();
  const existing = await db.getOptional<{ id: string }>(
    'select id from question_answers where couple_id = ? and user_id = ? and day = ?',
    [input.coupleId, input.userId, input.day],
  );
  if (existing) {
    await db.execute('update question_answers set text = ? where id = ?', [text, existing.id]);
    return;
  }
  const now = new Date().toISOString();
  await db.execute(
    'insert into question_answers (id, couple_id, user_id, day, question_id, text, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)',
    [randomUUID(), input.coupleId, input.userId, input.day, input.questionId, text, now, now],
  );
}
