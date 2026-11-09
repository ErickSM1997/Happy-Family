const expoPreset = require('jest-expo/jest-preset');

// Pacotes publicados só como ESM que o Jest precisa transformar (além dos do Expo).
const ESM_PACKAGES = ['@powersync'];
const transformIgnorePatterns = expoPreset.transformIgnorePatterns.map((pattern, i) =>
  i === 0 ? pattern.replace('(?!(', `(?!(${ESM_PACKAGES.join('|')}|`) : pattern,
);

// A réplica local (.stack) tem arquivos .snap do Postgres que o Jest confundiria com snapshots.
const modulePathIgnorePatterns = ['<rootDir>/.stack/', '<rootDir>/dist/'];

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'app',
      preset: 'jest-expo',
      resolver: 'react-native-reanimated/jest/resolver',
      testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
      moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        // Ícones: a versão CommonJS (a ESM vem como .mjs, que o Jest do Expo não transforma).
        '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
      },
      setupFiles: ['<rootDir>/jest.setup.js'],
      transformIgnorePatterns,
      modulePathIgnorePatterns,
    },
    {
      displayName: 'db',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/supabase/tests/**/*.test.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
      testTimeout: 30000,
      transformIgnorePatterns,
      modulePathIgnorePatterns,
    },
  ],
};
