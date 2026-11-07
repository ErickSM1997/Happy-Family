import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MIN_TOUCH } from '../tokens';
import { Button } from './Button';

test('Button exposes accessibilityRole and min 44pt target', async () => {
  const onPress = jest.fn();
  await render(<Button label="Começar" onPress={onPress} />);
  const button = screen.getByRole('button', { name: 'Começar' });
  const style = StyleSheet.flatten(button.props.style);
  expect(style.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('disabled or loading Button does not fire and says so to screen readers', async () => {
  const onPress = jest.fn();
  await render(<Button label="Enviar" onPress={onPress} loading />);
  const button = screen.getByRole('button', { name: 'Enviar' });
  expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  await fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
});
