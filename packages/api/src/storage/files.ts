import { randomUUID } from 'node:crypto';
import { mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Penyimpanan berkas lampiran di disk server (on-premise).
 *
 * Berkas ditulis dengan nama acak, bukan nama aslinya. Nama asli hanya
 * disimpan sebagai metadata di basis data. Ini menutup dua hal sekaligus:
 * tabrakan nama, dan nama berkas yang keluar dari direktori (`../../`).
 *
 * Direktori ini TIDAK pernah disajikan sebagai berkas statis — unduhan selalu
 * lewat rute yang memeriksa izin lebih dulu.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..');

export const uploadsDir = process.env.UPLOADS_DIR ?? join(repoRoot, 'uploads');

export async function ensureUploadsDir(): Promise<void> {
  await mkdir(uploadsDir, { recursive: true });
}

/** Nama acak untuk berkas di disk. Tidak pernah berasal dari masukan pengguna. */
export function newStoredName(): string {
  return randomUUID();
}

export function storedPath(storedName: string): string {
  // storedName selalu UUID yang kita bangkitkan sendiri, jadi tidak ada
  // komponen path di dalamnya. Pemeriksaan di bawah adalah jaring pengaman.
  if (storedName.includes('/') || storedName.includes('\\') || storedName.includes('..')) {
    throw new Error('nama berkas simpanan tidak sah');
  }
  return join(uploadsDir, storedName);
}

export async function storedFileExists(storedName: string): Promise<boolean> {
  try {
    await stat(storedPath(storedName));
    return true;
  } catch {
    return false;
  }
}

/**
 * Membuang berkas fisik. Berkas yang sudah tidak ada bukan galat — barisnya
 * memang sudah terhapus, dan itu keadaan akhir yang diinginkan.
 */
export async function removeStoredFiles(storedNames: string[]): Promise<void> {
  await Promise.all(
    storedNames.map((name) => rm(storedPath(name), { force: true }).catch(() => undefined)),
  );
}
