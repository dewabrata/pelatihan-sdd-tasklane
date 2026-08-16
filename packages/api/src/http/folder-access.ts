import type { Folder, FolderId, User } from '@tasklane/shared';
import { forbidden, notFound } from './app-error.js';
import type { Db } from '../db/query.js';
import * as foldersRepo from '../repo/folders.js';

/**
 * Penjaga akses folder — langkah 3 dan 4 dari bagan di design.md Keputusan 3.
 *
 * Ini titik risiko terbesar di seluruh perubahan. Dipanggil sebagai langkah
 * PERTAMA di setiap rute yang menyentuh folder, tugas, atau lampiran. Satu rute
 * yang lupa memanggilnya adalah lubang izin, bukan sekadar kelalaian gaya.
 *
 * Perhatikan bentuk penolakannya, karena keduanya sengaja berbeda:
 *
 *   folder tim yang bukan haknya   → 403 FORBIDDEN
 *   folder pribadi milik orang lain → 404 NOT_FOUND
 *
 * Membalas 403 sudah mengonfirmasi folder itu ada. Untuk folder tim itu tidak
 * masalah — keanggotaannya memang diketahui admin. Untuk folder pribadi,
 * keberadaannya sendiri adalah informasi yang tidak berhak diketahui orang
 * lain, termasuk admin. Karena itu folder pribadi milik orang lain dijawab
 * persis sama dengan folder yang memang tidak ada.
 *
 * Admin TIDAK mendapat jalan pintas ke folder pribadi. Tidak ada cabang
 * "kecuali admin" di sini, dan setiap usulan menambahkannya harus kembali ke
 * klien lebih dulu.
 */
export async function requireFolderAccess(
  user: User,
  folderId: FolderId,
  executor?: Db,
): Promise<Folder> {
  const folder = await foldersRepo.findById(folderId, executor);

  // Folder tidak ada. Jawaban ini harus tidak dapat dibedakan dari jawaban
  // untuk folder pribadi milik orang lain — lihat di bawah.
  if (!folder) throw notFound('Folder tidak ditemukan.');

  const anggota = await foldersRepo.isMember(folder.id, user.id, executor);
  if (anggota) return folder;

  if (folder.kind === 'pribadi') {
    // Pesannya sama persis dengan cabang "folder tidak ada" di atas — termasuk
    // kodenya, statusnya, dan kalimatnya. Perbedaan sekecil apa pun di sini
    // membocorkan keberadaan folder pribadi orang lain.
    throw notFound('Folder tidak ditemukan.');
  }

  throw forbidden('Anda bukan anggota folder ini.');
}

/**
 * Operasi pengelolaan folder tim: menambah dan mengeluarkan anggota, mengubah
 * nama folder tim. Khusus admin.
 *
 * Folder pribadi dikelola pemiliknya sendiri — admin tidak ikut campur, sesuai
 * jawaban klien atas pertanyaan 5.
 */
export function requireFolderManager(user: User, folder: Folder): void {
  if (folder.kind === 'pribadi') {
    if (folder.ownerId !== user.id) {
      // Sampai di sini hanya mungkin lewat folder pribadi milik sendiri, jadi
      // cabang ini adalah jaring pengaman kalau pemanggilnya keliru.
      throw notFound('Folder tidak ditemukan.');
    }
    return;
  }
  if (user.role !== 'admin') {
    throw forbidden('Hanya admin yang boleh mengelola folder tim.');
  }
}
