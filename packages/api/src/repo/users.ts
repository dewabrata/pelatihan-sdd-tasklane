import type { Role, User, UserId, UserSummary } from '@tasklane/shared';
import { db, type Db } from '../db/query.js';
import {
  mapUser,
  mapUserSummary,
  type UserRow,
  type UserWithHashRow,
} from './mappers.js';

/**
 * Semua SQL yang menyentuh tabel `users`. Rute tidak pernah menulis SQL sendiri.
 * Nilai selalu dikirim sebagai parameter bernomor ($1, $2) — tidak pernah
 * dirangkai ke dalam string kueri.
 */

const COLUMNS = 'id, email, name, role, deactivated_at, created_at';

export async function findById(id: UserId, executor?: Db): Promise<User | null> {
  const { rows } = await db(executor).query<UserRow>(
    `SELECT ${COLUMNS} FROM users WHERE id = $1`,
    [id],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

/** Dipakai hanya saat memverifikasi kata sandi; hash tidak pernah keluar dari sini. */
export async function findByEmailWithHash(
  email: string,
  executor?: Db,
): Promise<UserWithHashRow | null> {
  const { rows } = await db(executor).query<UserWithHashRow>(
    `SELECT ${COLUMNS}, password_hash FROM users WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0] ?? null;
}

export async function emailExists(email: string, executor?: Db): Promise<boolean> {
  const { rowCount } = await db(executor).query(
    'SELECT 1 FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  return (rowCount ?? 0) > 0;
}

export async function listAll(executor?: Db): Promise<UserSummary[]> {
  const { rows } = await db(executor).query<UserRow>(
    `SELECT ${COLUMNS} FROM users ORDER BY name`,
  );
  return rows.map(mapUserSummary);
}

export async function create(
  input: { email: string; name: string; role: Role; passwordHash: string },
  executor?: Db,
): Promise<User> {
  const { rows } = await db(executor).query<UserRow>(
    `INSERT INTO users (email, name, role, password_hash)
     VALUES (lower($1), $2, $3, $4)
     RETURNING ${COLUMNS}`,
    [input.email, input.name, input.role, input.passwordHash],
  );
  return mapUser(rows[0]);
}

export async function deactivate(id: UserId, executor?: Db): Promise<User | null> {
  const { rows } = await db(executor).query<UserRow>(
    `UPDATE users SET deactivated_at = now()
     WHERE id = $1 AND deactivated_at IS NULL
     RETURNING ${COLUMNS}`,
    [id],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

/**
 * Menghitung admin yang masih aktif.
 *
 * Dipakai untuk menolak penonaktifan admin aktif terakhir — tanpa admin, tidak
 * ada lagi yang bisa membuat akun atau mengelola folder tim, dan sistem terkunci
 * tanpa jalan masuk dari dalam aplikasi.
 */
export async function countActiveAdmins(executor?: Db): Promise<number> {
  const { rows } = await db(executor).query<{ count: string }>(
    `SELECT count(*)::text AS count FROM users
     WHERE role = 'admin' AND deactivated_at IS NULL`,
  );
  return Number(rows[0].count);
}
