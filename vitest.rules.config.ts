import { defineConfig } from 'vitest/config';

// Firestore security-rules tests. Run with `npm run test:rules` (starts the emulator first).
export default defineConfig({
  test: {
    include: ['tests/**/*.rules.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
});
