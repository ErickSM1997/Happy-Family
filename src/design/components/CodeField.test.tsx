import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { CodeField } from './CodeField';

function Harness({ onComplete }: { onComplete: (code: string) => void }) {
  const [code, setCode] = useState('');
  return <CodeField value={code} onChange={setCode} onComplete={onComplete} accessibilityLabel="Código de 6 dígitos" />;
}

test('CodeField pasting " 12 34 56 " fills six digits and calls onComplete("123456")', async () => {
  const onComplete = jest.fn();
  await render(<Harness onComplete={onComplete} />);
  const input = screen.getByLabelText('Código de 6 dígitos');
  await fireEvent.changeText(input, ' 12 34 56 ');
  expect(onComplete).toHaveBeenCalledWith('123456');
  // As caixas são visuais (o leitor de tela lê o campo); por isso a busca inclui elementos ocultos.
  for (const digit of ['1', '2', '3', '4', '5', '6']) {
    expect(screen.getByText(digit, { includeHiddenElements: true })).toBeTruthy();
  }
});

test('CodeField ignores letters and stops at six digits', async () => {
  const onComplete = jest.fn();
  await render(<Harness onComplete={onComplete} />);
  const input = screen.getByLabelText('Código de 6 dígitos');
  await fireEvent.changeText(input, 'ab12');
  expect(onComplete).not.toHaveBeenCalled();
  await fireEvent.changeText(input, '1234567890');
  expect(onComplete).toHaveBeenCalledWith('123456');
});
