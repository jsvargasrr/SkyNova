/** @type {import('jest').Config} */
process.env.FLIGHT_WINDOW_ENABLED = 'false';
process.env.ADMIN_USER ??= 'skynova';
process.env.ADMIN_PASSWORD ??= 'skynova';
process.env.ADMIN_SESSION_SECRET ??= 'skynova-demo-session';

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  testTimeout: 30000,
};
