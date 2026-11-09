// https://docs.expo.dev/guides/using-eslint/
import expoConfig from 'eslint-config-expo/flat.js';
import i18next from 'eslint-plugin-i18next';
import { defineConfig } from 'eslint/config';

/**
 * Nenhum texto fixo nas telas: tudo vem de src/locales.
 * Vale para texto entre tags e para os atributos que viram texto na tela
 * ou no leitor de tela.
 */
const TEXT_ATTRIBUTES = [
  'accessibilityLabel',
  'accessibilityHint',
  'aria-label',
  'placeholder',
  'title',
  'label',
  'subtitle',
  'message',
  'hint',
  'alt',
];

export default defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', '.stack/*', 'web/*', 'coverage/*', 'e2e/.results/*', 'e2e/screenshots/*', 'public/@powersync/*', 'supabase/functions/*/index.ts'],
  },
  {
    // i18next documenta o uso pelo export padrão (i18next.t, i18next.changeLanguage).
    rules: { 'import/no-named-as-default-member': 'off' },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/__tests__/**', 'src/app/dev-gallery.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': { include: TEXT_ATTRIBUTES },
        },
      ],
    },
  },
]);
