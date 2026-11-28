import { defineConfig } from 'vitest/config'

// Cloud tests run only inside the Firebase emulators (npm run test:cloud); `npm test` never needs them.
export default defineConfig({
  test: {
    include: ['tests/cloud/**/*.cloud.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
})
