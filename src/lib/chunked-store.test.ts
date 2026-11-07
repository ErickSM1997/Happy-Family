import { createChunkedStore, type KeyValueBackend } from './chunked-store';

function memoryBackend(): KeyValueBackend & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
    removeItem: async (key) => {
      data.delete(key);
    },
  };
}

test('chunked store round-trips 5 KB', async () => {
  const backend = memoryBackend();
  const store = createChunkedStore(backend, 1800);
  const value = JSON.stringify({ token: 'x'.repeat(5000), user: { name: 'Ana Lúcia' } });
  await store.setItem('sb-session', value);
  expect([...backend.data.values()].every((v) => v.length <= 1800)).toBe(true);
  expect(await store.getItem('sb-session')).toBe(value);
});

test('a shorter value removes the chunks left by a longer one', async () => {
  const backend = memoryBackend();
  const store = createChunkedStore(backend, 100);
  await store.setItem('k', 'a'.repeat(450));
  await store.setItem('k', 'b'.repeat(120));
  expect(await store.getItem('k')).toBe('b'.repeat(120));
  expect([...backend.data.keys()].filter((key) => key.startsWith('k.')).sort()).toEqual(['k.0', 'k.1', 'k.count']);
});

test('removeItem clears everything and missing keys read as null', async () => {
  const backend = memoryBackend();
  const store = createChunkedStore(backend, 100);
  await store.setItem('k', 'c'.repeat(250));
  await store.removeItem('k');
  expect(backend.data.size).toBe(0);
  expect(await store.getItem('k')).toBeNull();
});
