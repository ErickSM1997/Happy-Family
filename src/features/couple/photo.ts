import { useQuery } from '@tanstack/react-query';

import { signedPhotoUrl } from './couple-api';

/** Link temporário da foto (armazenamento privado). Renova antes de expirar. */
export function usePhotoUrl(path: string | null | undefined): string | null {
  const { data } = useQuery({
    queryKey: ['photo-url', path],
    queryFn: () => signedPhotoUrl(path as string),
    enabled: Boolean(path),
    staleTime: 50 * 60 * 1000,
  });
  return path ? (data ?? null) : null;
}
