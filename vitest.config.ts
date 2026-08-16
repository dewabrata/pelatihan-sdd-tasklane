import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['packages/api/tests/setup.ts'],
    // Uji integrasi berbagi satu basis data dan saling menghapus isinya lewat
    // TRUNCATE. Dijalankan berbarengan, keduanya akan saling menjatuhkan.
    fileParallelism: false,
  },
});
