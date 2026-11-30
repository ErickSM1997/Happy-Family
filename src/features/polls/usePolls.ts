import { useQuery } from '@powersync/react';

import { useMe } from '@/features/shell/useMe';
import type { PollOptionRow, PollRow, PollVoteRow } from '@/lib/powersync/schema';

export type PollWithVote = PollRow & { my_option: string | null };

/** Enquetes do casal (mais recentes primeiro), com o meu voto (que só eu tenho no aparelho). */
export function usePolls() {
  const { data } = useMe();
  return useQuery<PollWithVote>(
    `select p.*, v.option_id as my_option
       from polls p
       left join poll_votes v on v.poll_id = p.id and v.user_id = ?
      where p.deleted_at is null
      order by p.created_at desc`,
    [data?.userId ?? ''],
  );
}

export function usePoll(id: string | undefined) {
  const { data } = useMe();
  const poll = useQuery<PollRow>('select * from polls where id = ?', [id ?? '']);
  const options = useQuery<PollOptionRow>('select * from poll_options where poll_id = ? order by position', [id ?? '']);
  const vote = useQuery<PollVoteRow>('select * from poll_votes where poll_id = ? and user_id = ?', [id ?? '', data?.userId ?? '']);
  return {
    poll: poll.data[0] ?? null,
    options: options.data,
    myVote: vote.data[0] ?? null,
    isLoading: poll.isLoading || options.isLoading || vote.isLoading,
  };
}
