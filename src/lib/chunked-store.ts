/** Armazenamento chave/valor assíncrono (SecureStore no celular). */
export type KeyValueBackend = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/**
 * Guarda valores grandes (como a sessão) em pedaços, porque o SecureStore aceita pouco por chave.
 * Grava `<chave>.count` e `<chave>.0`, `<chave>.1`…
 */
export function createChunkedStore(backend: KeyValueBackend, chunkSize = 1800): KeyValueBackend {
  const countKey = (key: string) => `${key}.count`;
  const partKey = (key: string, i: number) => `${key}.${i}`;

  async function readCount(key: string): Promise<number> {
    const raw = await backend.getItem(countKey(key));
    const n = raw === null ? 0 : Number(raw);
    return Number.isInteger(n) && n > 0 ? n : 0;
  }

  return {
    async getItem(key) {
      const count = await readCount(key);
      if (count === 0) return null;
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const part = await backend.getItem(partKey(key, i));
        if (part === null) return null;
        parts.push(part);
      }
      return parts.join('');
    },

    async setItem(key, value) {
      const previous = await readCount(key);
      const parts: string[] = [];
      for (let i = 0; i < value.length; i += chunkSize) parts.push(value.slice(i, i + chunkSize));
      if (parts.length === 0) parts.push('');
      for (let i = 0; i < parts.length; i++) await backend.setItem(partKey(key, i), parts[i] ?? '');
      await backend.setItem(countKey(key), String(parts.length));
      for (let i = parts.length; i < previous; i++) await backend.removeItem(partKey(key, i));
    },

    async removeItem(key) {
      const count = await readCount(key);
      for (let i = 0; i < count; i++) await backend.removeItem(partKey(key, i));
      await backend.removeItem(countKey(key));
    },
  };
}
