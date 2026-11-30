import type { PollRow, PollVoteRow } from '@/lib/powersync/schema';

import { pollState, validatePoll, winningOption } from './model';

const poll = (over: Partial<PollRow>): PollRow =>
  ({
    id: 'p1',
    couple_id: 'c1',
    question: 'Pizza ou hambúrguer?',
    voted_1_at: null,
    voted_2_at: null,
    vote_1_option: null,
    vote_2_option: null,
    closed_at: null,
    drawn_option_id: null,
    drawn_at: null,
    ...over,
  }) as PollRow;
const vote = (option: string) => ({ option_id: option }) as PollVoteRow;

test('os cinco estados da enquete para mim', () => {
  expect(pollState(poll({}), null, 1)).toBe('vote');
  // O par já votou, eu não: continua "votar" (sem saber em quê).
  expect(pollState(poll({ voted_2_at: 'x' }), null, 1)).toBe('vote');
  expect(pollState(poll({ voted_1_at: 'x' }), vote('a'), 1)).toBe('waiting');
  const closed = { voted_1_at: 'x', voted_2_at: 'y', closed_at: 'z' };
  expect(pollState(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'a' }), vote('a'), 1)).toBe('agreed');
  expect(pollState(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'b' }), vote('a'), 2)).toBe('tie');
  expect(pollState(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'b', drawn_option_id: 'b' }), vote('a'), 1)).toBe('drawn');
});

test('a opção que ganhou: a dos dois ou a sorteada', () => {
  const closed = { voted_1_at: 'x', voted_2_at: 'y', closed_at: 'z' };
  expect(winningOption(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'a' }))).toBe('a');
  expect(winningOption(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'b' }))).toBeNull();
  expect(winningOption(poll({ ...closed, vote_1_option: 'a', vote_2_option: 'b', drawn_option_id: 'b' }))).toBe('b');
  expect(winningOption(poll({}))).toBeNull();
});

test('a pergunta e 2 a 4 opções diferentes', () => {
  expect(validatePoll({ question: 'Pizza ou hambúrguer?', options: ['Pizza', 'Hambúrguer'] })).toEqual({});
  expect(validatePoll({ question: '  ', options: ['A', 'B'] })).toEqual({ question: 'required' });
  expect(validatePoll({ question: 'Onde?', options: ['Praia', ' '] })).toEqual({ options: 'tooFew' });
  expect(validatePoll({ question: 'Onde?', options: ['Praia', 'praia '] })).toEqual({ options: 'duplicate' });
  expect(validatePoll({ question: 'Onde?', options: ['A', 'B', 'C', 'D', 'E'] })).toEqual({ options: 'tooMany' });
});
