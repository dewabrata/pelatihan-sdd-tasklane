import type { User } from '@tasklane/shared';

/**
 * Penyimpanan token sesi di sisi web.
 *
 * "Keluar" hanya membuang token di sini. Server tidak menyimpan daftar sesi,
 * jadi token yang sudah terlanjur disalin tetap sah sampai kedaluwarsa 12 jam
 * — konsekuensi yang disadari dan tercatat di design.md Keputusan 6.
 */

const TOKEN_KEY = 'tasklane.token';
const USER_KEY = 'tasklane.user';

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function readUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
