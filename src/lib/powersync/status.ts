import { useStatus } from '@powersync/react';

/** Estado da sincronização para as telas: ainda baixando pela primeira vez, enviando, conectado. */
export function useSyncState(): { connected: boolean; uploading: boolean; hasSynced: boolean } {
  const status = useStatus();
  return {
    connected: status.connected,
    uploading: Boolean(status.dataFlowStatus.uploading),
    hasSynced: Boolean(status.hasSynced),
  };
}
