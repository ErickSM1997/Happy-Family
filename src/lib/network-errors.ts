const NETWORK_MESSAGE = /network request failed|failed to fetch|fetch failed|networkerror|load failed|network error/i;

/** true quando o erro é falta de conexão (e não uma recusa do servidor). */
export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { name?: string; message?: string };
  if (e.name === 'AuthRetryableFetchError') return true;
  return typeof e.message === 'string' && NETWORK_MESSAGE.test(e.message);
}
