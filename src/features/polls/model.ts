import type { PollRow, PollVoteRow } from '@/lib/powersync/schema';

export type PollState = 'vote' | 'waiting' | 'agreed' | 'tie' | 'drawn';
export type Slot = 1 | 2;

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;

/** Em que pé a enquete está para mim. O voto do par só aparece depois que os dois votaram. */
export function pollState(poll: PollRow, myVote: Pick<PollVoteRow, 'option_id'> | null, _mySlot: Slot): PollState {
  if (!poll.closed_at) return myVote ? 'waiting' : 'vote';
  if (poll.drawn_option_id) return 'drawn';
  return poll.vote_1_option && poll.vote_1_option === poll.vote_2_option ? 'agreed' : 'tie';
}

/** A opção escolhida: a mesma dos dois ou a sorteada. Nulo enquanto não houver uma. */
export function winningOption(poll: PollRow): string | null {
  if (!poll.closed_at) return null;
  if (poll.drawn_option_id) return poll.drawn_option_id;
  return poll.vote_1_option && poll.vote_1_option === poll.vote_2_option ? poll.vote_1_option : null;
}

export type PollErrors = { question?: 'required'; options?: 'tooFew' | 'tooMany' | 'duplicate' };

export function validatePoll(input: { question: string; options: string[] }): PollErrors {
  const errors: PollErrors = {};
  if (!input.question.trim()) errors.question = 'required';
  const options = input.options.map((o) => o.trim()).filter(Boolean);
  if (options.length < MIN_OPTIONS) errors.options = 'tooFew';
  else if (options.length > MAX_OPTIONS) errors.options = 'tooMany';
  else if (new Set(options.map((o) => o.toLocaleLowerCase())).size !== options.length) errors.options = 'duplicate';
  return errors;
}
