// Qual parte de Afazeres está aberta (Tarefas ou Listas): lembrada no aparelho e usada pelo "+".
import { useSyncExternalStore } from 'react';

import { kv } from '@/lib/kv';

export type TodoSegment = 'tasks' | 'lists';
const KEY = 'todo:segment';

let current: TodoSegment = 'tasks';
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    kv.get(KEY)
      .then((saved) => {
        if (saved === 'tasks' || saved === 'lists') {
          current = saved;
          emit();
        }
      })
      .catch(() => undefined);
  }
  return () => listeners.delete(listener);
}

export function getTodoSegment(): TodoSegment {
  return current;
}

export function setTodoSegment(value: TodoSegment) {
  current = value;
  emit();
  kv.set(KEY, value).catch(() => undefined);
}

export function useTodoSegment(): TodoSegment {
  return useSyncExternalStore(subscribe, getTodoSegment, getTodoSegment);
}
