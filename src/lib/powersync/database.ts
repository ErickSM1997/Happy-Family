// Banco local no celular (SQLite pelo op-sqlite). A versão web fica em database.web.ts.
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { PowerSyncDatabase } from '@powersync/react-native';

import { AppSchema } from './schema';

export const DB_FILENAME = 'casal.db';

export function openDatabase(): AbstractPowerSyncDatabase {
  return new PowerSyncDatabase({ schema: AppSchema, database: { dbFilename: DB_FILENAME } });
}
