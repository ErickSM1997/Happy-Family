const expoPreset = require('jest-expo/jest-preset');

// Pacotes publicados só como ESM que o Jest precisa transformar (além dos do Expo).
const ESM_PACKAGES = ['@powersync'];
const transformIgnorePatterns = expoPreset.transformIgnorePatterns.map((pattern, i) =>
  i === 0 ? pattern.replace('(?!(', `(?!(${ESM_PACKAGES.join('|')}|`) : pattern,
);

/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'app',
      preset: 'jest-expo',
      resolver: 'react-native-reanimated/jest/resolver',
      testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
      setupFiles: ['<rootDir>/jest.setup.js'],
      transformIgnorePatterns,
    },
    {
      displayName: 'db',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/supabase/tests/**/*.test.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
      testTimeout: 30000,
      transformIgnorePatterns,
    },
  ],
};
