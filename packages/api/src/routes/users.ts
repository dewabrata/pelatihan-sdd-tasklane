import { Router } from 'express';
import { MIN_PASSWORD_LENGTH, type Role } from '@tasklane/shared';
import { AppError, notFound, operationNotSupported } from '../http/app-error.js';
import { requireAuth, requireAdmin, currentUser } from '../http/auth.js';
import { Validator, body } from '../http/validate.js';
import { hashPassword } from '../auth/password.js';
import * as usersRepo from '../repo/users.js';

export const userRoutes = Router();

const ROLES: readonly Role[] = ['admin', 'anggota'];

userRoutes.get('/users', requireAuth, requireAdmin, (_req, res, next) => {
  void usersRepo.listAll().then((users) => res.json(users)).catch(next);
});

/**
 * Membuat akun. Hanya admin — tidak ada pendaftaran mandiri.
 */
userRoutes.post('/users', requireAuth, requireAdmin, (req, res, next) => {
  void (async () => {
    try {
      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['email', 'name', 'role', 'password']);
      const email = v.requiredText(b.email, 'email', 'E-mail');
      const name = v.requiredText(b.name, 'name', 'Nama');
      const role = v.oneOf(b.role, ROLES, 'role', 'Peran');
      const password = v.requiredText(b.password, 'password', 'Kata sandi');

      if (password && password.length < MIN_PASSWORD_LENGTH) {
        v.add('password', `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`);
      }
      if (email && !email.includes('@')) {
        v.add('email', 'E-mail tidak sah.');
      }
      v.throwIfInvalid();

      if (await usersRepo.emailExists(email as string)) {
        throw new AppError('EMAIL_TAKEN', 'E-mail itu sudah dipakai akun lain.');
      }

      const user = await usersRepo.create({
        email: email as string,
        name: name as string,
        role: role as Role,
        passwordHash: await hashPassword(password as string),
      });
      res.status(201).json(user);
    } catch (err) {
      next(err);
    }
  })();
});

/**
 * Menonaktifkan akun. Akun tidak pernah dihapus — menghapusnya memutus jejak
 * siapa yang dulu mengerjakan apa.
 *
 * Admin aktif terakhir tidak dapat dinonaktifkan. Tanpa penjagaan ini, satu
 * klik bisa mengunci sistem tanpa jalan masuk: tidak ada lagi yang bisa membuat
 * akun, mengelola folder tim, atau mengaktifkan siapa pun kembali.
 */
userRoutes.post('/users/:userId/deactivate', requireAuth, requireAdmin, (req, res, next) => {
  void (async () => {
    try {
      const target = await usersRepo.findById(req.params.userId);
      if (!target) throw notFound('Akun tidak ditemukan.');

      if (target.deactivatedAt !== null) {
        res.json(target);
        return;
      }

      if (target.role === 'admin' && (await usersRepo.countActiveAdmins()) <= 1) {
        throw operationNotSupported(
          'Ini admin aktif terakhir. Angkat admin lain lebih dulu sebelum menonaktifkan akun ini.',
        );
      }

      const updated = await usersRepo.deactivate(target.id);
      if (!updated) throw notFound('Akun tidak ditemukan.');

      // Catatan: tugas yang PIC-nya orang ini tetap menempel padanya sampai ia
      // dikeluarkan dari foldernya. Perpindahan PIC terjadi per folder, karena
      // yang menerima adalah admin yang melakukan tindakan di folder itu.
      res.json(updated);
    } catch (err) {
      next(err);
    }
  })();
});

/** Dipakai penjaga rute lain untuk memastikan akun tujuan masih aktif. */
export async function assertActiveUser(userId: string): Promise<void> {
  const user = await usersRepo.findById(userId);
  if (!user) throw notFound('Pengguna tidak ditemukan.');
  if (user.deactivatedAt !== null) {
    throw new AppError('PIC_DEACTIVATED', 'Akun itu sudah dinonaktifkan.');
  }
}

export { currentUser };
