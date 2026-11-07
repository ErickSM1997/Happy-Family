// Envio da fila de alterações do aparelho para o Supabase (PostgREST, com o token da pessoa).
// As regras de acesso (RLS), as permissões por coluna e os gatilhos do banco validam cada operação.
//
// Este arquivo também roda direto no Node (testes de sincronização em tests/sync): só importa pacotes,
// nada de "@/".
import { UpdateType } from '@powersync/common';
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import type { SupabaseClient } from '@supabase/supabase-js';

export type UploadLog = (message: string) => void;

type UploadError = { code?: string; message?: string };

// Recusas que tentar de novo não resolve: dado inválido (22…), restrição do banco (23…), regra de
// acesso (42501), regra de negócio (P0001) e pedido que o PostgREST não aceita (PGRST1…/PGRST2…).
// O resto (rede, servidor fora, token vencido) volta para a fila e o PowerSync tenta de novo.
const FATAL_CODES = [/^22[0-9A-Z]{3}$/, /^23[0-9A-Z]{3}$/, /^42501$/, /^P0001$/, /^PGRST[12]\d\d$/];

export function isFatalUploadError(error: UploadError | null | undefined): boolean {
  const code = error?.code;
  return typeof code === 'string' && FATAL_CODES.some((pattern) => pattern.test(code));
}

/**
 * Cria o `uploadData` do conector: envia uma transação por vez.
 * PUT vira insert que ignora o id repetido (reenviar não duplica); PATCH envia só os campos alterados
 * (vale a última alteração de cada campo); DELETE apaga pelo id.
 * Uma recusa definitiva é registrada e pulada: a fila não trava e, no próximo ponto de sincronização,
 * a cópia local volta a ser igual à do servidor.
 */
export function createUploader(supabase: SupabaseClient, log: UploadLog = () => undefined) {
  return async function uploadData(database: AbstractPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) return;

    for (const entry of transaction.crud) {
      const table = supabase.from(entry.table);
      let result: { error: UploadError | null };
      if (entry.op === UpdateType.PUT) {
        result = await table.upsert({ ...entry.opData, id: entry.id }, { onConflict: 'id', ignoreDuplicates: true });
      } else if (entry.op === UpdateType.PATCH) {
        result = await table.update(entry.opData ?? {}).eq('id', entry.id);
      } else {
        result = await table.delete().eq('id', entry.id);
      }

      if (result.error) {
        if (!isFatalUploadError(result.error)) throw result.error;
        log(`alteração recusada pelo servidor (${entry.table} ${entry.op} ${entry.id}): ${result.error.code} ${result.error.message ?? ''}`);
      }
    }

    await transaction.complete();
  };
}
