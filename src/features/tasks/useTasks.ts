import { useQuery } from '@powersync/react';

import type { TaskNudgeRow, TaskRow } from '@/lib/powersync/schema';

export function useTasks() {
  return useQuery<TaskRow>('select * from tasks where deleted_at is null');
}

export function useTask(id: string | undefined) {
  return useQuery<TaskRow>('select * from tasks where id = ?', [id ?? '']);
}

export function useTaskNudges(taskId: string | undefined) {
  return useQuery<TaskNudgeRow>('select * from task_nudges where task_id = ? order by created_at desc', [taskId ?? '']);
}
