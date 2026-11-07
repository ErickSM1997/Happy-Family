import { render, screen } from '@testing-library/react-native';

import { useReduceMotion } from '../motion';
import { Confetti } from './Confetti';

jest.mock('../motion', () => ({ ...jest.requireActual('../motion'), useReduceMotion: jest.fn() }));
const mockedReduceMotion = jest.mocked(useReduceMotion);

// Os pedaços de confete são decorativos (ocultos do leitor de tela), por isso a busca inclui ocultos.
const pieces = () => screen.queryAllByTestId('confetti-piece', { includeHiddenElements: true });

test('Confetti renders nothing when reduce motion is on', async () => {
  mockedReduceMotion.mockReturnValue(true);
  await render(<Confetti burst={1} />);
  expect(pieces()).toHaveLength(0);
});

test('Confetti renders pieces when motion is allowed', async () => {
  mockedReduceMotion.mockReturnValue(false);
  await render(<Confetti burst={1} />);
  expect(pieces().length).toBeGreaterThan(10);
});
