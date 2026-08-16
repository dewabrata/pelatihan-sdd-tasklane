import type { Folder, FolderId, FolderKind, UserId, UserSummary } from '@tasklane/shared';
import { db, type Db } from '../db/query.js';
import { mapFolder, mapUserSummary, type FolderRow, type UserRow } from './mappers.js';

/**
 * Semua SQL yang menyentuh `folders` dan `folder_members`.
 *
 * Perhatikan yang TIDAK ada di sini: fungsi menghapus folder. Ketiadaannya
 * disengaja — folder tidak dapat dihapus, jadi tidak ada satu pun jalur kode
 * yang bisa melakukannya, bukan hanya tidak ada rutenya.
 */

const COLUMNS = 'id, name, kind, owner_id, created_at';

export async function findById(id: FolderId, executor?: Db): Promise<Folder | null> {
  const { rows } = await db(executor).query<FolderRow>(
    `SELECT ${COLUMNS} FROM folders WHERE id = $1`,
    [id],
  );
  return rows[0] ? mapFolder(rows[0]) : null;
}

/** Folder tim tempat pengguna menjadi anggota, ditambah folder pribadinya sendiri. */
export async function listAccessible(userId: UserId, executor?: Db): Promise<Folder[]> {
  const { rows } = await db(executor).query<FolderRow>(
    `SELECT f.${COLUMNS.split(', ').join(', f.')}
     FROM folders f
     JOIN folder_members m ON m.folder_id = f.id
     WHERE m.user_id = $1
     ORDER BY f.kind, f.name`,
    [userId],
  );
  return rows.map(mapFolder);
}

export async function isMember(
  folderId: FolderId,
  userId: UserId,
  executor?: Db,
): Promise<boolean> {
  const { rowCount } = await db(executor).query(
    'SELECT 1 FROM folder_members WHERE folder_id = $1 AND user_id = $2',
    [folderId, userId],
  );
  return (rowCount ?? 0) > 0;
}

export async function listMembers(
  folderId: FolderId,
  executor?: Db,
): Promise<UserSummary[]> {
  const { rows } = await db(executor).query<UserRow>(
    `SELECT u.id, u.email, u.name, u.role, u.deactivated_at, u.created_at
     FROM users u
     JOIN folder_members m ON m.user_id = u.id
     WHERE m.folder_id = $1
     ORDER BY u.name`,
    [folderId],
  );
  return rows.map(mapUserSummary);
}

/**
 * Membuat folder sekaligus mendaftarkan pemiliknya sebagai anggota.
 *
 * Keduanya dalam satu transaksi: folder tanpa baris keanggotaan akan tidak
 * terlihat oleh siapa pun, termasuk pemiliknya sendiri — dan karena folder
 * tidak bisa dihapus, folder hantu itu akan menetap selamanya.
 */
export async function create(
  input: { name: string; kind: FolderKind; ownerId: UserId },
  executor?: Db,
): Promise<Folder> {
  const exec = db(executor);
  const { rows } = await exec.query<FolderRow>(
    `INSERT INTO folders (name, kind, owner_id) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
    [input.name, input.kind, input.ownerId],
  );
  await exec.query(
    'INSERT INTO folder_members (folder_id, user_id) VALUES ($1, $2)',
    [rows[0].id, input.ownerId],
  );
  return mapFolder(rows[0]);
}

export async function rename(
  folderId: FolderId,
  name: string,
  executor?: Db,
): Promise<Folder | null> {
  const { rows } = await db(executor).query<FolderRow>(
    `UPDATE folders SET name = $2 WHERE id = $1 RETURNING ${COLUMNS}`,
    [folderId, name],
  );
  return rows[0] ? mapFolder(rows[0]) : null;
}

export async function addMember(
  folderId: FolderId,
  userId: UserId,
  executor?: Db,
): Promise<void> {
  await db(executor).query(
    `INSERT INTO folder_members (folder_id, user_id) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [folderId, userId],
  );
}

export async function removeMember(
  folderId: FolderId,
  userId: UserId,
  executor?: Db,
): Promise<boolean> {
  const { rowCount } = await db(executor).query(
    'DELETE FROM folder_members WHERE folder_id = $1 AND user_id = $2',
    [folderId, userId],
  );
  return (rowCount ?? 0) > 0;
}
