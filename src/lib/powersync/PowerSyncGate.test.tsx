import type { AbstractPowerSyncDatabase, PowerSyncBackendConnector } from '@powersync/common';
import { render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { kv } from '@/lib/kv';

import { PowerSyncGate } from './PowerSyncGate';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('./database', () => ({ openDatabase: jest.fn() }));
jest.mock('@/lib/kv', () => {
  const store = new Map<string, string>();
  return {
    kv: {
      get: jest.fn(async (k: string) => store.get(k) ?? null),
      set: jest.fn(async (k: string, v: string) => void store.set(k, v)),
      remove: jest.fn(async (k: string) => void store.delete(k)),
      _store: store,
    },
  };
});

const store = (kv as unknown as { _store: Map<string, string> })._store;

function fakeDb() {
  const calls: string[] = [];
  const db = {
    connect: jest.fn(async () => void calls.push('connect')),
    disconnect: jest.fn(async () => void calls.push('disconnect')),
    disconnectAndClear: jest.fn(async () => void calls.push('clear')),
  };
  return { db: db as unknown as AbstractPowerSyncDatabase, raw: db, calls };
}

const connector = { fetchCredentials: async () => null, uploadData: async () => undefined } as PowerSyncBackendConnector;

function gate(db: AbstractPowerSyncDatabase, userId: string | null, active: boolean) {
  return (
    <PowerSyncGate database={db} connector={connector} userId={userId} active={active}>
      <Text>app</Text>
    </PowerSyncGate>
  );
}

beforeEach(() => store.clear());

test('PowerSyncGate limpa o banco ao sair', async () => {
  const { db, raw } = fakeDb();
  store.set('bootstrap:u1', '{}');
  const view = await render(gate(db, 'u1', true));
  await waitFor(() => expect(raw.connect).toHaveBeenCalledTimes(1));
  expect(store.get('powersync:owner')).toBe('u1');

  await view.rerender(gate(db, null, false));
  await waitFor(() => expect(raw.disconnectAndClear).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(store.has('powersync:owner')).toBe(false));
  expect(store.has('bootstrap:u1')).toBe(false);
});

test('conecta só com espaço', async () => {
  const { db, raw } = fakeDb();
  const view = await render(gate(db, 'u1', false));
  await waitFor(() => expect(raw.disconnect).toHaveBeenCalled());
  expect(raw.connect).not.toHaveBeenCalled();
  await view.rerender(gate(db, 'u1', true));
  await waitFor(() => expect(raw.connect).toHaveBeenCalledTimes(1));
  expect(raw.disconnectAndClear).not.toHaveBeenCalled();
});

test('outra pessoa no mesmo aparelho: apaga o banco da anterior antes de conectar', async () => {
  const { db, calls } = fakeDb();
  store.set('powersync:owner', 'u1');
  await render(gate(db, 'u2', true));
  await waitFor(() => expect(calls).toEqual(['clear', 'connect']));
  expect(store.get('powersync:owner')).toBe('u2');
});
