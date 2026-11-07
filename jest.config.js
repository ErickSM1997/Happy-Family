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
    },
    {
      displayName: 'db',
      preset: 'jest-expo/node',
      testMatch: ['<rootDir>/supabase/tests/**/*.test.ts'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
      testTimeout: 30000,
    },
  ],
};
