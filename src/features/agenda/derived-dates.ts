// Datas que já existem no perfil e no espaço do casal e aparecem na agenda sem ninguém cadastrar:
// o aniversário de cada um e o aniversário do casal. Só leitura.
import type { Bootstrap } from '@/features/couple/bootstrap';
import type { EventRow } from '@/lib/powersync/schema';

const PREFIX = 'derived:';

export const isDerived = (eventId: string) => eventId.startsWith(PREFIX);

function yearly(id: string, kind: 'birthday' | 'anniversary', date: string, ownerId: string | null, title: string): EventRow {
  return {
    id: `${PREFIX}${id}`,
    couple_id: null,
    created_by: null,
    created_at: null,
    updated_at: null,
    deleted_at: null,
    title,
    kind,
    start_date: date,
    start_time: null,
    end_date: date,
    end_time: null,
    timezone: null,
    location: null,
    notes: null,
    category_id: null,
    owner_id: ownerId,
    repeat: 'yearly',
    repeat_interval: 1,
    repeat_weekdays: 0,
    repeat_until: null,
    reminders: 0,
  };
}

export function derivedEvents(boot: Bootstrap): EventRow[] {
  const out: EventRow[] = [];
  if (boot.couple) out.push(yearly(`anniversary:${boot.couple.id}`, 'anniversary', boot.couple.startedOn, null, ''));
  if (boot.profile.birthday) out.push(yearly(`birthday:${boot.profile.id}`, 'birthday', boot.profile.birthday, boot.profile.id, boot.profile.name ?? ''));
  if (boot.partner?.birthday) out.push(yearly(`birthday:${boot.partner.id}`, 'birthday', boot.partner.birthday, boot.partner.id, boot.partner.name ?? ''));
  return out;
}
