import i18next from 'i18next';

import {
  availableLanguages,
  extraKeys,
  initI18n,
  missingKeys,
  resolveLanguage,
  setLanguage,
} from '@/lib/i18n';

test.each(['es', 'en'])('every key in %s exists in pt-BR', (language) => {
  expect(extraKeys(language)).toEqual([]);
});

test('availableLanguages returns only pt-BR while es/en are incomplete', () => {
  expect(missingKeys('es').length).toBeGreaterThan(0);
  expect(missingKeys('en').length).toBeGreaterThan(0);
  expect(availableLanguages()).toEqual(['pt-BR']);
});

test('interpolation and plural (dias juntos: 1 dia / 2 dias)', async () => {
  await initI18n('pt-BR');
  expect(i18next.t('common:daysTogether', { count: 1 })).toBe('1 dia juntos');
  expect(i18next.t('common:daysTogether', { count: 2 })).toBe('2 dias juntos');
  expect(i18next.t('common:daysTogether', { count: 1698 })).toBe('1.698 dias juntos');
  expect(i18next.t('onboarding:code.body', { email: 'ana@exemplo.com' })).toContain('ana@exemplo.com');
});

test('language falls back to pt-BR for Portuguese variants and unsupported languages', () => {
  expect(resolveLanguage(null, ['pt-PT'])).toBe('pt-BR');
  expect(resolveLanguage(null, ['fr-FR', 'de-DE'])).toBe('pt-BR');
  expect(resolveLanguage('en', ['pt-BR'])).toBe('pt-BR');
});

test('setLanguage ignores languages that are not available yet', async () => {
  await initI18n('pt-BR');
  await setLanguage('en');
  expect(i18next.language).toBe('pt-BR');
});
