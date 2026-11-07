// Banco local na web (SQLite em WebAssembly, num worker). O Metro não reescreve o endereço dos
// workers, então eles são copiados para public/@powersync (npm run web:assets, também no postinstall).
import type { AbstractPowerSyncDatabase } from '@powersync/common';
import { PowerSyncDatabase } from '@powersync/web';

import { AppSchema } from './schema';

export const DB_FILENAME = 'casal.db';
const WORKER = '/@powersync/worker.js';

export function openDatabase(): AbstractPowerSyncDatabase {
  return new PowerSyncDatabase({
    schema: AppSchema,
    database: { dbFilename: DB_FILENAME, worker: WORKER },
    sync: { worker: WORKER },
  });
}
