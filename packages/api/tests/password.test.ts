import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../src/auth/password.js';

// Skenario: "Kata sandi MUST NOT disimpan dalam bentuk teks biasa"
// (specs/user-auth/spec.md — Requirement: Masuk dengan email dan kata sandi)

describe('hashing kata sandi', () => {
  it('tidak pernah menghasilkan kata sandi apa adanya', async () => {
    const plain = 'rahasia-sekali';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash).not.toContain(plain);
    expect(hash.startsWith('$2')).toBe(true);
  });

  it('menghasilkan hash berbeda untuk kata sandi yang sama', async () => {
    // Salt yang berbeda tiap kali. Dua akun dengan kata sandi sama tidak boleh
    // terlihat sama di basis data.
    const a = await hashPassword('kata-sandi-sama');
    const b = await hashPassword('kata-sandi-sama');
    expect(a).not.toBe(b);
  });

  it('menerima kata sandi yang benar', async () => {
    const hash = await hashPassword('kata-sandi-benar');
    await expect(verifyPassword('kata-sandi-benar', hash)).resolves.toBe(true);
  });

  it('menolak kata sandi yang salah', async () => {
    const hash = await hashPassword('kata-sandi-benar');
    await expect(verifyPassword('kata-sandi-salah', hash)).resolves.toBe(false);
  });
});
