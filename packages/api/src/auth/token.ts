import jwt from 'jsonwebtoken';
import type { Role, UserId } from '@tasklane/shared';
import { tokenExpired, unauthenticated } from '../http/app-error.js';

/**
 * Token bertanda tangan berisi userId dan role, berlaku 12 jam.
 *
 * Server tidak menyimpan daftar sesi aktif. Akibat yang harus dipahami:
 * "keluar" hanya membuang token di sisi web — token yang sudah terlanjur
 * disalin tetap sah sampai kedaluwarsa.
 *
 * Peran ikut di dalam token demi kepraktisan, tetapi untuk operasi sensitif
 * peran dibaca ulang dari basis data. Begitu pula status nonaktif — lihat
 * requireAuth di http/auth.ts.
 */

const TWELVE_HOURS_SECONDS = 12 * 60 * 60;

export interface TokenPayload {
  userId: UserId;
  role: Role;
}

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 16) {
    throw new Error(
      'JWT_SECRET belum diisi atau terlalu pendek (minimal 16 karakter). ' +
        'Server sengaja menolak jalan dengan kunci lemah.',
    );
  }
  return value;
}

export function issueToken(payload: TokenPayload): string {
  return jwt.sign(payload, secret(), { expiresIn: TWELVE_HOURS_SECONDS });
}

export function readToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, secret());
    if (typeof decoded === 'string') throw new Error('bentuk token tidak dikenali');
    return { userId: String(decoded.userId), role: decoded.role as Role };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw tokenExpired();
    throw unauthenticated('Token tidak sah.');
  }
}
