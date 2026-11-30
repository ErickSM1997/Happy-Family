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
    effort: column.integer,
    rotation: column.text,
    logged: column.integer,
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
  daily_question: column.integer,
  question_time: column.text,
  question_answered: column.integer,
  poll_created: column.integer,
  poll_closed: column.integer,
  idea_match: column.integer,
  plan_scheduled: column.integer,
  note_new: column.integer,
  updated_at: column.text,
});

// Fase 3 (supabase/migrations/20261130000*): catálogos de todos, segredos de cada um e o que é do casal.
// Catálogos: o id chega como texto ("1"); os textos por idioma chegam como JSON em texto.
const questions = new Table({ theme: column.text, texts: column.text });

const idea_cards = new Table({
  content: column.text,
  duration: column.text,
  energy: column.text,
  place: column.text,
  cost: column.text,
  premium: column.integer,
});

// Só da própria pessoa (o par nunca recebe).
const question_answers = new Table(
  {
    couple_id: column.text,
    user_id: column.text,
    day: column.text,
    question_id: column.integer,
    text: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { by_day: ['day'] } },
);

const poll_votes = new Table(
  {
    couple_id: column.text,
    poll_id: column.text,
    user_id: column.text,
    option_id: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { by_poll: ['poll_id'] } },
);

const idea_swipes = new Table({
  couple_id: column.text,
  user_id: column.text,
  idea_id: column.integer,
  liked: column.integer,
  created_at: column.text,
  updated_at: column.text,
});

// Do casal. Em daily_questions e nas colunas de resultado de polls, só o servidor escreve.
const daily_questions = new Table(
  {
    couple_id: column.text,
    day: column.text,
    question_id: column.integer,
    answered_1_at: column.text,
    answered_2_at: column.text,
    answer_1: column.text,
    answer_2: column.text,
    revealed_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { by_day: ['day'] } },
);

const polls = new Table({
  ...shared,
  question: column.text,
  voted_1_at: column.text,
  voted_2_at: column.text,
  vote_1_option: column.text,
  vote_2_option: column.text,
  closed_at: column.text,
  drawn_option_id: column.text,
  drawn_at: column.text,
});

const poll_options = new Table(
  {
    couple_id: column.text,
    poll_id: column.text,
    created_by: column.text,
    label: column.text,
    position: column.integer,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { by_poll: ['poll_id'] } },
);

const couple_ideas = new Table({ ...shared, title: column.text, note: column.text, place: column.text });

const plans = new Table({
  ...shared,
  idea_id: column.integer,
  couple_idea_id: column.text,
  title: column.text,
  matched_at: column.text,
  event_id: column.text,
  done_at: column.text,
  review: column.text,
});

const notes = new Table({ ...shared, text: column.text });

// O id do cartão é o id da própria pessoa.
const know_cards = new Table({
  couple_id: column.text,
  user_id: column.text,
  clothing_size: column.text,
  shoe_size: column.text,
  ring_size: column.text,
  coffee_order: column.text,
  favorite_foods: column.text,
  food_restrictions: column.text,
  flowers: column.text,
  dislikes: column.text,
  notes: column.text,
  created_at: column.text,
  updated_at: column.text,
});

const stories = new Table({ ...shared, title: column.text, happened_on: column.text, body: column.text, place: column.text });

const story_photos = new Table(
  {
    ...shared,
    story_id: column.text,
    storage_path: column.text,
    width: column.integer,
    height: column.integer,
    position: column.real,
  },
  { indexes: { by_story: ['story_id'] } },
);

export const AppSchema = new Schema({
  categories,
  events,
  tasks,
  task_nudges,
  lists,
  list_items,
  notification_prefs,
  questions,
  idea_cards,
  question_answers,
  poll_votes,
  idea_swipes,
  daily_questions,
  polls,
  poll_options,
  couple_ideas,
  plans,
  notes,
  know_cards,
  stories,
  story_photos,
});

export type Database = (typeof AppSchema)['types'];
export type CategoryRow = Database['categories'];
export type EventRow = Database['events'];
export type TaskRow = Database['tasks'];
export type TaskNudgeRow = Database['task_nudges'];
export type ListRow = Database['lists'];
export type ListItemRow = Database['list_items'];
export type NotificationPrefsRow = Database['notification_prefs'];
export type QuestionRow = Database['questions'];
export type IdeaCardRow = Database['idea_cards'];
export type QuestionAnswerRow = Database['question_answers'];
export type PollVoteRow = Database['poll_votes'];
export type IdeaSwipeRow = Database['idea_swipes'];
export type DailyQuestionRow = Database['daily_questions'];
export type PollRow = Database['polls'];
export type PollOptionRow = Database['poll_options'];
export type CoupleIdeaRow = Database['couple_ideas'];
export type PlanRow = Database['plans'];
export type NoteRow = Database['notes'];
export type KnowCardRow = Database['know_cards'];
export type StoryRow = Database['stories'];
export type StoryPhotoRow = Database['story_photos'];
