import words from '@/locales/pt-BR/effort.json';

import { suggestEffort } from './effort';

test('sugere o peso pelo título, sem ligar para acento ou maiúsculas', () => {
  expect(suggestEffort('Faxina no banheiro', words)).toBe(3);
  expect(suggestEffort('lavar a louça', words)).toBe(2);
  expect(suggestEffort('Tirar o LIXO', words)).toBe(1);
  expect(suggestEffort('Comprar presente', words)).toBe(2);
  expect(suggestEffort('Lavar o banheiro e tirar o lixo', words)).toBe(3);
});
