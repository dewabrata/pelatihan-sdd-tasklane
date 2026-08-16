import type { RequestHandler } from 'express';
import type { User } from '@tasklane/shared';
import { accountDeactivated, forbidden, unauthenticated } from './app-error.js';
import { readToken } from '../auth/token.js';
import * as usersRepo from '../repo/users.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Pengguna yang sudah terverifikasi, dibaca dari basis data. */
      user?: User;
    }
  }
}

/**
 * Langkah 1 dan 2 dari bagan penjaga di design.md Keputusan 3.
 *
 * Perhatikan bahwa pengguna dibaca ulang dari basis data setiap permintaan,
 * bukan dipercaya dari isi token. Alasannya: peran dan status nonaktif ada di
 * dalam token yang tanda tangannya tetap sah sampai 12 jam. Tanpa pembacaan
 * ulang, "nonaktifkan akun" baru benar-benar berlaku setengah hari kemudian —
 * dan itu bukan yang dijanjikan spec.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) {
    next(unauthenticated());
    return;
  }

  void (async () => {
    try {
      const payload = readToken(header.slice('Bearer '.length).trim());
      const user = await usersRepo.findById(payload.userId);

      if (!user) {
        // Akun tidak pernah dihapus, jadi ini berarti tokennya palsu atau
        // basis datanya sudah dipulihkan dari cadangan yang lebih lama.
        next(unauthenticated('Token tidak sah.'));
        return;
      }
      if (user.deactivatedAt !== null) {
        next(accountDeactivated());
        return;
      }

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  })();
};

/** Pengguna yang sudah pasti ada — dipanggil setelah requireAuth. */
export function currentUser(req: Express.Request): User {
  if (!req.user) {
    // Sampai di sini berarti ada rute yang lupa memasang requireAuth.
    throw unauthenticated();
  }
  return req.user;
}

/**
 * Langkah 5 dari bagan: operasi khusus admin.
 *
 * Perannya berasal dari `req.user`, yang dibaca dari basis data — bukan dari
 * klaim di dalam token. Pencabutan peran karena itu berlaku seketika.
 */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  const user = currentUser(req);
  if (user.role !== 'admin') {
    next(forbidden('Tindakan ini hanya untuk admin.'));
    return;
  }
  next();
};
