import type { EventRow } from '@/lib/powersync/schema';

/** Evento completo para testes, com o que não importar preenchido. */
export function ev(partial: Partial<EventRow> & { id: string }): EventRow {
  return {
    couple_id: 'c1',
    created_by: 'a',
    created_at: '2026-11-01T12:00:00Z',
    updated_at: '2026-11-01T12:00:00Z',
    deleted_at: null,
    title: 'Evento',
    kind: 'event',
    start_date: '2026-11-20',
    start_time: null,
    end_date: '2026-11-20',
    end_time: null,
    timezone: 'America/Sao_Paulo',
    location: null,
    notes: null,
    category_id: null,
    owner_id: null,
    repeat: 'none',
    repeat_interval: 1,
    repeat_weekdays: 0,
    repeat_until: null,
    reminders: 0,
    ...partial,
  };
}
