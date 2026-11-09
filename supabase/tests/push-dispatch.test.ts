import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type DispatchDeps, dispatch, type ExpoTicket, type PushRow, renderPush } from '../functions/_shared/push';
import { MESSAGES } from '../functions/_shared/messages';

const pt = JSON.parse(readFileSync(join(__dirname, '../../src/locales/pt-BR/push.json'), 'utf8'));
const tasks = JSON.parse(readFileSync(join(__dirname, '../../src/locales/pt-BR/tasks.json'), 'utf8'));

const row = (over: Partial<PushRow>): PushRow => ({
  id: 1,
  user_id: 'u1',
  type: 'task_assigned',
  data: { title: 'Pagar a luz', actor: 'Ana' },
  url: '/task/t1',
  locale: 'pt-BR',
  tokens: ['ExponentPushToken[a]'],
  ...over,
});

test('textos em pt-BR com nome e título', () => {
  expect(renderPush(row({}), MESSAGES)).toEqual({ title: 'Ana passou uma tarefa para você', body: 'Pagar a luz' });
  expect(renderPush(row({ type: 'task_completed', data: { title: 'Lavar a louça', actor: 'Bruno' } }), MESSAGES)).toEqual({
    title: 'Bruno concluiu uma tarefa',
    body: 'Lavar a louça',
  });
  expect(renderPush(row({ type: 'task_nudge', data: { title: 'pagar a luz', actor: 'Ana', level: 3 } }), MESSAGES)).toEqual({
    title: 'Ana te deu uma cutucada',
    body: 'Última chamada: “pagar a luz” conta com você hoje!',
  });
  expect(
    renderPush(row({ type: 'event_reminder', data: { title: 'Jantar', offset: 'hour', all_day: false, time: '20:00' } }), MESSAGES),
  ).toEqual({ title: 'Jantar', body: 'Começa em 1 hora, às 20:00.' });
  expect(renderPush(row({ type: 'event_reminder', data: { title: 'Feira', offset: 'atTime', all_day: true } }), MESSAGES)).toEqual({
    title: 'Feira',
    body: 'É hoje!',
  });
  expect(renderPush(row({ type: 'important_date', data: { kind: 'birthday', name: 'Bruno', derived: true } }), MESSAGES).title).toBe(
    'Hoje é aniversário de Bruno',
  );
  expect(renderPush(row({ type: 'milestone', data: { kind: 'years', value: 1 } }), MESSAGES).title).toBe('1 ano juntos hoje!');
  expect(renderPush(row({ type: 'milestone', data: { kind: 'days', value: 100 } }), MESSAGES).title).toBe('100 dias juntos hoje!');
});

test('idioma sem tradução usa pt-BR; sem nome, "Seu par"', () => {
  expect(renderPush(row({ locale: 'en', data: { title: 'Pagar a luz', actor: null } }), MESSAGES).title).toBe(
    'Seu par passou uma tarefa para você',
  );
});

test('a cutucada chega com o mesmo texto que o app mostra antes de enviar', () => {
  for (const level of [1, 2, 3]) expect(pt.task_nudge[`level${level}`]).toBe(tasks.nudge[`level${level}`]);
});

test('messages.ts está em dia com src/locales/*/push.json (npm run push:messages)', () => {
  expect(MESSAGES['pt-BR']).toEqual(pt);
});

function deps(rows: PushRow[], tickets: ExpoTicket[] | Error) {
  const finished: { sent: number[]; failed: number[]; error: string | null }[] = [];
  const dropped: string[][] = [];
  const sentMessages: unknown[] = [];
  const d: DispatchDeps = {
    claim: async () => rows,
    send: async (messages) => {
      sentMessages.push(...messages);
      if (tickets instanceof Error) throw tickets;
      return tickets;
    },
    finish: async (sent, failed, error) => void finished.push({ sent, failed, error }),
    dropTokens: async (tokens) => void dropped.push(tokens),
  };
  return { d, finished, dropped, sentMessages };
}

test('envia, tira tokens que não existem mais e marca o que foi', async () => {
  const rows = [row({ id: 1, tokens: ['ExponentPushToken[a]', 'ExponentPushToken[b]'] }), row({ id: 2, tokens: [] })];
  const { d, finished, dropped, sentMessages } = deps(rows, [
    { status: 'ok', id: 'x' },
    { status: 'error', message: 'não registrado', details: { error: 'DeviceNotRegistered' } },
  ]);
  await expect(dispatch(d, MESSAGES)).resolves.toEqual({ sent: 2, failed: 0, dropped: 1 });
  expect(sentMessages).toEqual([
    expect.objectContaining({ to: 'ExponentPushToken[a]', title: 'Ana passou uma tarefa para você', data: { url: '/task/t1' } }),
    expect.objectContaining({ to: 'ExponentPushToken[b]' }),
  ]);
  expect(dropped).toEqual([['ExponentPushToken[b]']]);
  expect(finished).toEqual([{ sent: [1, 2], failed: [], error: null }]);
});

test('erro no envio marca falha sem perder a linha (tenta de novo depois)', async () => {
  const { d, finished } = deps([row({ id: 7 })], new Error('fora do ar'));
  await expect(dispatch(d, MESSAGES)).resolves.toEqual({ sent: 0, failed: 1, dropped: 0 });
  expect(finished).toEqual([{ sent: [], failed: [7], error: 'Error: fora do ar' }]);
});

test('fila vazia não chama o envio', async () => {
  const { d, finished, sentMessages } = deps([], []);
  await expect(dispatch(d, MESSAGES)).resolves.toEqual({ sent: 0, failed: 0, dropped: 0 });
  expect(sentMessages).toEqual([]);
  expect(finished).toEqual([]);
});
