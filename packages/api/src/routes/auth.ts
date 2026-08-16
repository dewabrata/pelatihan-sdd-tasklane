import { Router } from 'express';
import type { LoginResponse } from '@tasklane/shared';
import { unauthenticated } from '../http/app-error.js';
import { requireAuth, currentUser } from '../http/auth.js';
import { Validator, body } from '../http/validate.js';
import { verifyPassword } from '../auth/password.js';
import { issueToken } from '../auth/token.js';
import { mapUser } from '../repo/mappers.js';
import * as usersRepo from '../repo/users.js';

export const authRoutes = Router();

/**
 * Masuk.
 *
 * Kredensial salah TIDAK pernah membedakan antara "e-mail tidak terdaftar" dan
 * "kata sandi salah" — keduanya menghasilkan pesan yang sama persis.
 * Membedakannya berarti memberi tahu penyerang e-mail mana yang terdaftar.
 *
 * Verifikasi kata sandi tetap dijalankan meski e-mail tidak ditemukan, memakai
 * hash palsu, supaya waktu responsnya tidak ikut membocorkan jawabannya.
 */
authRoutes.post('/auth/login', (req, res, next) => {
  void (async () => {
    try {
      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['email', 'password']);
      const email = v.requiredText(b.email, 'email', 'E-mail');
      const password = v.requiredText(b.password, 'password', 'Kata sandi');
      v.throwIfInvalid();

      const row = await usersRepo.findByEmailWithHash(email as string);
      const salah = unauthenticated('E-mail atau kata sandi tidak cocok.');

      const hash = row?.password_hash ?? '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
      const cocok = await verifyPassword(password as string, hash);

      if (!row || !cocok) throw salah;
      if (row.deactivated_at !== null) throw salah;

      const user = mapUser(row);
      const payload: LoginResponse = {
        token: issueToken({ userId: user.id, role: user.role }),
        user,
      };
      res.json(payload);
    } catch (err) {
      next(err);
    }
  })();
});

authRoutes.get('/me', requireAuth, (req, res) => {
  res.json(currentUser(req));
});
