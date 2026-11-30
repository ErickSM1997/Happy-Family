import { supabase } from '@/lib/supabase';

export class DrawOfflineError extends Error {}

/** Sorteio no servidor (os dois veem o mesmo resultado). Sem internet, não dá. */
export async function drawPoll(pollId: string): Promise<string> {
  const { data, error } = await supabase.rpc('draw_poll', { p_poll: pollId });
  if (error) {
    if (/network|fetch/i.test(error.message ?? '')) throw new DrawOfflineError(error.message);
    throw new Error(error.message);
  }
  return data as string;
}
