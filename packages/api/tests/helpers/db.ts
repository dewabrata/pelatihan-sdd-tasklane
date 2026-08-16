import { getPool } from '../../src/db/pool.js';
import { hashPassword } from '../../src/auth/password.js';
import { issueToken } from '../../src/auth/token.js';
import * as usersRepo from '../../src/repo/users.js';
import type { Role, User } from '@tasklane/shared';

/**
 * Pembantu untuk uji yang benar-benar menyentuh basis data.
 *
 * Uji ini butuh PostgreSQL yang hidup. Bila DATABASE_URL tidak diisi, berkas
 * ujinya melewati dirinya sendiri dengan keterangan jelas — bukan gagal, dan
 * bukan pula lolos diam-diam seolah sudah teruji.
 */

export const databaseAvailable = Boolean(process.env.DATABASE_URL);

export const skipWithoutDatabase = databaseAvailable
  ? false
  : 'DATABASE_URL belum diisi — jalankan `docker compose up -d` lalu `npm run migrate`.';

export async function resetDatabase(): Promise<void> {
  await getPool().query(
    'TRUNCATE attachments, tasks, folder_members, folders, users RESTART IDENTITY CASCADE',
  );
}

export async function makeUser(
  overrides: { email?: string; name?: string; role?: Role; password?: string } = {},
): Promise<{ user: User; token: string; password: string }> {
  const password = overrides.password ?? 'kata-sandi-uji';
  const user = await usersRepo.create({
    email: overrides.email ?? `orang-${Math.random().toString(36).slice(2, 8)}@contoh.id`,
    name: overrides.name ?? 'Orang Uji',
    role: overrides.role ?? 'anggota',
    passwordHash: await hashPassword(password),
  });
  return { user, token: issueToken({ userId: user.id, role: user.role }), password };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
