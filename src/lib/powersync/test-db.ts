// Só para testes: o banco local de verdade (SQLite em memória), com as mesmas tabelas do AppSchema
// e os métodos do PowerSync que as gravações (features/*-repo.ts) usam. Assim os testes rodam o SQL
// de verdade, em vez de conferir o texto das consultas.
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import Database from 'better-sqlite3';

import { AppSchema } from './schema';

type Params = unknown[];

export function memoryDb(): AbstractPowerSyncDatabase {
  const sqlite = new Database(':memory:');
  for (const table of AppSchema.tables) {
    const columns = table.columns.map((c) => `${c.name} ${c.type}`).join(', ');
    sqlite.exec(`create table ${table.name} (id text primary key not null, ${columns})`);
  }

  const context = {
    execute: async (sql: string, params: Params = []) => {
      const statement = sqlite.prepare(sql);
      if (statement.reader) return { rows: { _array: statement.all(...params) }, rowsAffected: 0 };
      return { rowsAffected: statement.run(...params).changes };
    },
    getAll: async <T>(sql: string, params: Params = []) => sqlite.prepare(sql).all(...params) as T[],
    getOptional: async <T>(sql: string, params: Params = []) => (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
    get: async <T>(sql: string, params: Params = []) => {
      const row = sqlite.prepare(sql).get(...params) as T | undefined;
      if (row === undefined) throw new Error('nenhuma linha');
      return row;
    },
  };

  const transaction = async <T>(fn: (tx: typeof context) => Promise<T>): Promise<T> => {
    sqlite.exec('begin');
    try {
      const result = await fn(context);
      sqlite.exec('commit');
      return result;
    } catch (error) {
      sqlite.exec('rollback');
      throw error;
    }
  };

  return { ...context, writeTransaction: transaction, readTransaction: transaction } as unknown as AbstractPowerSyncDatabase;
}
