// Tabelas que o aparelho guarda no SQLite local e sincroniza pelo PowerSync.
// Espelham supabase/migrations/20261107000300_organization.sql. Booleanos chegam como 0/1, datas
// como texto ("AAAA-MM-DD"), horas como "HH:MM:SS" e instantes como texto ISO.
//
// Também roda direto no Node (testes em tests/sync): só importa pacotes, nada de "@/".
import { column, Schema, Table } from '@powersync/common';

const shared = {
  couple_id: column.text,
  created_by: column.text,
  created_at: column.text,
  updated_at: column.text,
  deleted_at: column.text,
};

const categories = new Table({ ...shared, name: column.text, color: column.text });

const events = new Table(
  {
    ...shared,
    title: column.text,
    kind: column.text,
    start_date: column.text,
    start_time: column.text,
    end_date: column.text,
    end_time: column.text,
    timezone: column.text,
    location: column.text,
    notes: column.text,
    category_id: column.text,
    owner_id: column.text,
    repeat: column.text,
    repeat_interval: column.integer,
    repeat_weekdays: column.integer,
    repeat_until: column.text,
    reminders: column.integer,
  },
  { indexes: { by_start: ['start_date'] } },
);

const tasks = new Table(
  {
    ...shared,
    title: column.text,
    note: column.text,
    assignee_id: column.text,
    due_date: column.text,
    repeat: column.text,
    repeat_interval: column.integer,
    series_id: column.text,
    done_at: column.text,
    done_by: column.text,
  },
  { indexes: { by_due: ['due_date'] } },
);

const task_nudges = new Table(
  { couple_id: column.text, task_id: column.text, level: column.integer, created_by: column.text, created_at: column.text },
  { indexes: { by_task: ['task_id'] } },
);

const lists = new Table({ ...shared, name: column.text, kind: column.text, icon: column.text, checked_to_end: column.integer });

const list_items = new Table(
  {
    ...shared,
    list_id: column.text,
    title: column.text,
    quantity: column.text,
    note: column.text,
    position: column.real,
    checked_at: column.text,
    checked_by: column.text,
  },
  { indexes: { by_list: ['list_id'] } },
);

const notification_prefs = new Table({
  all_enabled: column.integer,
  task_assigned: column.integer,
  task_completed: column.integer,
  task_nudge: column.integer,
  event_reminder: column.integer,
  important_date: column.integer,
  milestone: column.integer,
  updated_at: column.text,
});

export const AppSchema = new Schema({ categories, events, tasks, task_nudges, lists, list_items, notification_prefs });

export type Database = (typeof AppSchema)['types'];
export type CategoryRow = Database['categories'];
export type EventRow = Database['events'];
export type TaskRow = Database['tasks'];
export type TaskNudgeRow = Database['task_nudges'];
export type ListRow = Database['lists'];
export type ListItemRow = Database['list_items'];
export type NotificationPrefsRow = Database['notification_prefs'];
