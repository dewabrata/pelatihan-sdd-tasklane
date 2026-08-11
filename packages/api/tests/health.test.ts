import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';

// Test ini cuma memastikan kerangka repo sudah jalan.
// Test yang sebenarnya Anda tulis di Sesi 6 (Materi S2.2),
// diturunkan dari acceptance criteria — bukan dari kode.

describe('kerangka repo', () => {
  it('createApp menghasilkan aplikasi express', () => {
    const app = createApp();
    expect(typeof app.listen).toBe('function');
  });
});
