import type { Bootstrap } from '@/features/couple/bootstrap';

import { derivedEvents } from './derived-dates';
import { expandOccurrences } from './occurrences';

const boot = (over: { myBirthday?: string | null; partnerBirthday?: string | null; partner?: boolean } = {}): Bootstrap => ({
  userId: 'a',
  profile: {
    id: 'a',
    name: 'Ana',
    photoPath: null,
    pronoun: 'she',
    birthday: over.myBirthday ?? null,
    locale: 'pt-BR',
    timezone: 'America/Sao_Paulo',
    awakeFrom: '08:00',
    awakeUntil: '23:00',
  },
  consent: { needed: false, termsVersion: 'v', privacyVersion: 'v' },
  couple: { id: 'c1', startedOn: '2021-03-14', timezone: 'America/Sao_Paulo', mySlot: 1, premium: false, distanceMode: false, createdOn: null },
  partner:
    over.partner === false
      ? null
      : {
          id: 'b',
          name: 'Bruno',
          photoPath: null,
          pronoun: 'he',
          birthday: over.partnerBirthday ?? null,
          timezone: 'Europe/Lisbon',
          slot: 2,
          awakeFrom: '08:00',
          awakeUntil: '23:00',
        },
  invite: null,
});

test('aniversários do perfil e a data do casal viram datas anuais', () => {
  const events = derivedEvents(boot({ myBirthday: '1994-05-02', partnerBirthday: '1992-11-20' }));
  expect(events.map((e) => [e.id, e.kind, e.start_date, e.repeat, e.owner_id])).toEqual([
    ['derived:anniversary:c1', 'anniversary', '2021-03-14', 'yearly', null],
    ['derived:birthday:a', 'birthday', '1994-05-02', 'yearly', 'a'],
    ['derived:birthday:b', 'birthday', '1992-11-20', 'yearly', 'b'],
  ]);
  const nov = expandOccurrences(events, '2026-11-01', '2026-11-30', 'America/Sao_Paulo');
  expect(nov.map((o) => [o.eventId, o.startDate])).toEqual([['derived:birthday:b', '2026-11-20']]);
});

test('sem aniversário cadastrado, só a data do casal', () => {
  expect(derivedEvents(boot({ partner: false })).map((e) => e.id)).toEqual(['derived:anniversary:c1']);
});
