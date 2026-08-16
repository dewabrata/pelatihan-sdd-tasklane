import { Router } from 'express';
import type { BoardView, TaskCard } from '@tasklane/shared';
import { requireAuth, currentUser } from '../http/auth.js';
import { requireFolderAccess } from '../http/folder-access.js';
import * as tasksRepo from '../repo/tasks.js';
import type { Folder } from '@tasklane/shared';

export const boardRoutes = Router();

boardRoutes.use(requireAuth);

/**
 * Menyusun papan dari satu daftar kartu.
 *
 * Pengelompokan dilakukan di server supaya web menerima papan yang sudah jadi
 * dalam satu permintaan — bukan memanggil tiga kali lalu menggabungkan sendiri.
 */
function toBoard(folder: Folder | null, cards: TaskCard[]): BoardView {
  return {
    folder,
    belumDikerjakan: cards.filter((c) => c.status === 'belum_dikerjakan'),
    sedangDikerjakan: cards.filter((c) => c.status === 'sedang_dikerjakan'),
    selesai: cards.filter((c) => c.status === 'selesai'),
  };
}

boardRoutes.get('/folders/:folderId/board', (req, res, next) => {
  void (async () => {
    try {
      const folder = await requireFolderAccess(currentUser(req), req.params.folderId);
      // Tugas terarsip tidak pernah ikut — penyaringannya ada di kueri.
      res.json(toBoard(folder, await tasksRepo.listForBoard(folder.id)));
    } catch (err) {
      next(err);
    }
  })();
});

/** Arsip tunduk pada aturan izin folder yang sama persis dengan papan. */
boardRoutes.get('/folders/:folderId/archive', (req, res, next) => {
  void (async () => {
    try {
      const folder = await requireFolderAccess(currentUser(req), req.params.folderId);
      res.json(await tasksRepo.listArchived(folder.id));
    } catch (err) {
      next(err);
    }
  })();
});

/**
 * Papan "Tugas Saya".
 *
 * Satu kueri atas seluruh folder yang dapat diakses, bukan mengambil semua
 * folder lalu menyaring di klien. Akibatnya aturan "dikeluarkan dari folder →
 * tugas hilang dari Tugas Saya" berlaku dengan sendirinya, tanpa kode pembersih.
 */
boardRoutes.get('/my-tasks', (req, res, next) => {
  void (async () => {
    try {
      const cards = await tasksRepo.listMyTasks(currentUser(req).id);
      res.json(toBoard(null, cards));
    } catch (err) {
      next(err);
    }
  })();
});
