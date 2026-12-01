import { render, screen } from '@testing-library/react-native';

import type { People } from '@/features/agenda/useAgenda';
import { initI18n } from '@/lib/i18n';

import { BalanceCardView } from './BalanceCard';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../useBalance', () => ({ useBalance: jest.fn() }));

const people: People = {
  me: { id: 'a', name: 'Ana', slot: 1, timezone: 'America/Sao_Paulo' },
  partner: { id: 'b', name: 'Bruno', slot: 2, timezone: 'America/Sao_Paulo', pronoun: null },
  distanceMode: false,
};

beforeAll(async () => {
  await initI18n('pt-BR');
});

test('semana equilibrada: diz que dividiram bem e mostra as duas barras', async () => {
  await render(<BalanceCardView people={people} points={{ a: { doing: 4, remembering: 2 }, b: { doing: 3, remembering: 2 } }} openTasks={[]} />);
  expect(screen.getByTestId('balance-headline').props.children).toBe('Vocês dividiram bem esta semana.');
  expect(screen.getByLabelText('Fazer: Você 57%, Bruno 43%')).toBeTruthy();
});

test('semana pesada para a Ana: sugere uma tarefa para o Bruno', async () => {
  const open = [{ id: 't1', title: 'Faxina no banheiro', effort: 3, assignee_id: null, done_at: null, deleted_at: null, logged: 0, due_date: null }];
  await render(
    <BalanceCardView people={people} points={{ a: { doing: 9, remembering: 3 }, b: { doing: 1, remembering: 0 } }} openTasks={open as never} />,
  );
  expect(screen.getByTestId('balance-headline').props.children).toBe('Esta semana você segurou mais.');
  expect(screen.getByTestId('balance-suggestion').props.children).toBe('Que tal Bruno puxar “Faxina no banheiro”?');
});

test('sem par: não aparece', async () => {
  await render(<BalanceCardView people={{ ...people, partner: null }} points={{ a: { doing: 9, remembering: 3 } }} openTasks={[]} />);
  expect(screen.queryByTestId('balance-card')).toBeNull();
});
