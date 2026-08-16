import { describe, it, expect, beforeAll } from 'vitest';
import jwt from 'jsonwebtoken';
import { issueToken, readToken } from '../src/auth/token.js';
import { AppError } from '../src/http/app-error.js';

// Skenario dari specs/user-auth/spec.md — Requirement: Sesi kedaluwarsa

const SECRET = 'kunci-uji-yang-cukup-panjang';

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

describe('token sesi', () => {
  it('token yang masih berlaku dibaca sebagai pemiliknya', () => {
    const token = issueToken({ userId: 'user-1', role: 'admin' });
    expect(readToken(token)).toEqual({ userId: 'user-1', role: 'admin' });
  });

  it('token kedaluwarsa ditolak dengan TOKEN_EXPIRED', () => {
    const expired = jwt.sign({ userId: 'user-1', role: 'anggota' }, SECRET, {
      expiresIn: -1,
    });

    try {
      readToken(expired);
      throw new Error('seharusnya menolak');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      // Dipisah dari UNAUTHENTICATED supaya web bisa membedakan "belum masuk"
      // dari "sesi habis" saat menyusun pesan.
      expect((err as AppError).code).toBe('TOKEN_EXPIRED');
    }
  });

  it('token bertanda tangan kunci lain ditolak', () => {
    const asing = jwt.sign({ userId: 'user-1', role: 'admin' }, 'kunci-orang-lain-panjang');

    try {
      readToken(asing);
      throw new Error('seharusnya menolak');
    } catch (err) {
      expect((err as AppError).code).toBe('UNAUTHENTICATED');
    }
  });

  it('server menolak jalan dengan kunci yang terlalu pendek', () => {
    const asli = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'pendek';
    try {
      expect(() => issueToken({ userId: 'user-1', role: 'admin' })).toThrow(/JWT_SECRET/);
    } finally {
      process.env.JWT_SECRET = asli;
    }
  });
});
