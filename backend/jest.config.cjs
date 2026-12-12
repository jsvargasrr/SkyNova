/** @type {import('jest').Config} */
process.env.FLIGHT_WINDOW_ENABLED = 'false';

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  testTimeout: 30000,
};
