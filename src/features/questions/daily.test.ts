import fixture from '../../../supabase/tests/fixtures/daily-question.json';

import type { DailyQuestionRow } from '@/lib/powersync/schema';

import { coupleToday, partnerAnswer, partnerAnswered, questionForDay, questionState, questionStreak, questionText } from './daily';

test('a pergunta do dia segue o mesmo arquivo de casos do banco', () => {
  for (const c of fixture.cases) {
    expect({ name: c.name, n: questionForDay(c.firstDay, c.day, c.count) }).toEqual({ name: c.name, n: c.expected });
  }
});

test('o dia troca à meia-noite do fuso do casal, não do aparelho', () => {
  // 02:30 em Lisboa (aparelho) ainda é 23:30 do dia anterior em São Paulo (casal).
  const now = new Date('2026-11-30T02:30:00Z');
  expect(coupleToday('America/Sao_Paulo', now)).toBe('2026-11-29');
  expect(coupleToday('Europe/Lisbon', now)).toBe('2026-11-30');
  expect(questionForDay('2026-11-01', coupleToday('America/Sao_Paulo', now), 372)).toBe(29);
});

const row = (over: Partial<DailyQuestionRow>): DailyQuestionRow =>
  ({
    id: 'd1',
    couple_id: 'c1',
    day: '2026-11-30',
    question_id: 30,
    answered_1_at: null,
    answered_2_at: null,
    answer_1: null,
    answer_2: null,
    revealed_at: null,
    created_at: null,
    updated_at: null,
    ...over,
  }) as DailyQuestionRow;

test('estados: responder, aguardando o par e revelado', () => {
  expect(questionState(null, null)).toBe('answer');
  expect(questionState(null, row({ answered_2_at: 'x' }))).toBe('answer');
  expect(questionState({ text: 'Minha' }, null)).toBe('waiting');
  expect(questionState({ text: 'Minha' }, row({ answered_1_at: 'x' }))).toBe('waiting');
  expect(questionState({ text: 'Minha' }, row({ answered_1_at: 'x', answered_2_at: 'y', revealed_at: 'z' }))).toBe('revealed');
});

test('o par respondeu: sim ou não, e o texto só depois de revelado', () => {
  const waiting = row({ answered_2_at: 'x' });
  expect(partnerAnswered(waiting, 1)).toBe(true);
  expect(partnerAnswered(waiting, 2)).toBe(false);
  expect(partnerAnswer(waiting, 1)).toBeNull();
  const revealed = row({ answered_1_at: 'x', answered_2_at: 'y', revealed_at: 'z', answer_1: 'Da Ana', answer_2: 'Do Bruno' });
  expect(partnerAnswer(revealed, 1)).toBe('Do Bruno');
  expect(partnerAnswer(revealed, 2)).toBe('Da Ana');
});

test('sequência: conta dias seguidos com as duas respostas, com recorde', () => {
  const days = (list: [string, boolean][]) => list.map(([day, revealed]) => ({ day, revealed }));
  // Hoje ainda não revelado: a sequência de ontem continua viva.
  expect(
    questionStreak(
      days([
        ['2026-11-25', true],
        ['2026-11-26', true],
        ['2026-11-27', true],
        ['2026-11-28', true],
        ['2026-11-29', true],
        ['2026-11-30', false],
      ]),
      '2026-11-30',
    ),
  ).toEqual({ current: 5, record: 5 });
  // Um dia sem as duas respostas zera; o recorde fica.
  expect(
    questionStreak(
      days([
        ['2026-11-20', true],
        ['2026-11-21', true],
        ['2026-11-22', true],
        ['2026-11-23', true],
        ['2026-11-24', false],
        ['2026-11-28', true],
        ['2026-11-29', true],
        ['2026-11-30', true],
      ]),
      '2026-11-30',
    ),
  ).toEqual({ current: 3, record: 4 });
  // Ontem passou em branco: zerou.
  expect(questionStreak(days([['2026-11-28', true]]), '2026-11-30')).toEqual({ current: 0, record: 1 });
  expect(questionStreak([], '2026-11-30')).toEqual({ current: 0, record: 0 });
});

test('texto da pergunta no idioma, com o pt-BR de reserva', () => {
  const texts = JSON.stringify({ 'pt-BR': 'Qual é a sua comida de conforto?', en: "What's your comfort food?" });
  expect(questionText(texts, 'en')).toBe("What's your comfort food?");
  expect(questionText(texts, 'es')).toBe('Qual é a sua comida de conforto?');
  expect(questionText(null, 'pt-BR')).toBe('');
  expect(questionText('não é json', 'pt-BR')).toBe('');
});
