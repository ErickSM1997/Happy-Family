import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState } from './EmptyState';

test('EmptyState renders its action', async () => {
  const onAction = jest.fn();
  await render(
    <EmptyState title="Nada por aqui ainda" message="Que tal começar?" actionLabel="Criar a primeira" onAction={onAction} />,
  );
  expect(screen.getByText('Nada por aqui ainda')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Criar a primeira' }));
  expect(onAction).toHaveBeenCalledTimes(1);
});
