import { useQueries } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { supabase } from '@/lib/supabase';

export const PHOTOS_BUCKET = 'photos';
const MAX_SIDE = 1600;

/** Sem internet: a foto não sobe (o texto da história já ficou salvo no aparelho). */
export class PhotoOfflineError extends Error {}

/** Caminho da foto no armazenamento: sempre começa pela pasta do casal (regra do servidor). */
export function storyPhotoPath(coupleId: string, storyId: string, photoId: string): string {
  return `${coupleId}/stories/${storyId}/${photoId}.jpg`;
}

const isOffline = (e: unknown) => /network|fetch|offline|internet/i.test(e instanceof Error ? e.message : String(e));

/**
 * Reduz para no máximo 1600 px no lado maior (JPEG), envia para a pasta do casal e devolve caminho e tamanho.
 * width/height são os da foto escolhida (a galeria já informa); foto menor não é ampliada.
 */
export async function uploadStoryPhoto(input: {
  coupleId: string;
  storyId: string;
  uri: string;
  width?: number;
  height?: number;
}): Promise<{ path: string; width: number; height: number }> {
  const context = ImageManipulator.manipulate(input.uri);
  const { width = 0, height = 0 } = input;
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(width >= height ? { width: MAX_SIDE, height: null } : { width: null, height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const path = storyPhotoPath(input.coupleId, input.storyId, randomUUID());
  try {
    const body = await (await fetch(saved.uri)).arrayBuffer();
    const { error } = await supabase.storage.from(PHOTOS_BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
  } catch (e) {
    if (isOffline(e)) throw new PhotoOfflineError('offline');
    throw e;
  }
  return { path, width: saved.width, height: saved.height };
}

async function signedUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(PHOTOS_BUCKET).createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

/** Links temporários das fotos (armazenamento privado), na mesma ordem dos caminhos. */
export function useSignedUrls(paths: readonly string[]): (string | null)[] {
  const results = useQueries({
    queries: paths.map((path) => ({ queryKey: ['photo-url', PHOTOS_BUCKET, path], queryFn: () => signedUrl(path), staleTime: 50 * 60 * 1000 })),
  });
  return results.map((r) => r.data ?? null);
}
