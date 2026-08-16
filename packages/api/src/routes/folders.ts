import { Router } from 'express';
import type { FolderKind, RemoveMemberResponse } from '@tasklane/shared';
import { forbidden, notFound, operationNotSupported } from '../http/app-error.js';
import { requireAuth, currentUser } from '../http/auth.js';
import { requireFolderAccess, requireFolderManager } from '../http/folder-access.js';
import { Validator, body } from '../http/validate.js';
import { withTransaction } from '../db/query.js';
import * as foldersRepo from '../repo/folders.js';
import * as tasksRepo from '../repo/tasks.js';
import * as usersRepo from '../repo/users.js';

export const folderRoutes = Router();

const KINDS: readonly FolderKind[] = ['pribadi', 'tim'];

folderRoutes.use(requireAuth);

/** Folder tim tempat pengguna menjadi anggota, ditambah folder pribadinya sendiri. */
folderRoutes.get('/folders', (req, res, next) => {
  void foldersRepo
    .listAccessible(currentUser(req).id)
    .then((folders) => res.json(folders))
    .catch(next);
});

/**
 * Membuat folder. Folder pribadi boleh dibuat siapa pun; folder tim khusus admin.
 */
folderRoutes.post('/folders', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['name', 'kind']);
      const name = v.requiredText(b.name, 'name', 'Nama folder');
      const kind = v.oneOf(b.kind, KINDS, 'kind', 'Jenis folder');
      v.throwIfInvalid();

      if (kind === 'tim' && user.role !== 'admin') {
        throw forbidden('Hanya admin yang boleh membuat folder tim.');
      }

      const folder = await foldersRepo.create({
        name: name as string,
        kind: kind as FolderKind,
        ownerId: user.id,
      });
      res.status(201).json(folder);
    } catch (err) {
      next(err);
    }
  })();
});

folderRoutes.get('/folders/:folderId', (req, res, next) => {
  void (async () => {
    try {
      const folder = await requireFolderAccess(currentUser(req), req.params.folderId);
      res.json(folder);
    } catch (err) {
      next(err);
    }
  })();
});

folderRoutes.patch('/folders/:folderId', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const folder = await requireFolderAccess(user, req.params.folderId);
      requireFolderManager(user, folder);

      const b = body(req);
      const v = new Validator();
      // `kind` sengaja tidak diterima: jenis folder tidak dapat diubah setelah
      // folder dibuat.
      v.rejectUnknown(b, ['name']);
      const name = v.requiredText(b.name, 'name', 'Nama folder');
      v.throwIfInvalid();

      const updated = await foldersRepo.rename(folder.id, name as string);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  })();
});

folderRoutes.get('/folders/:folderId/members', (req, res, next) => {
  void (async () => {
    try {
      const folder = await requireFolderAccess(currentUser(req), req.params.folderId);
      res.json(await foldersRepo.listMembers(folder.id));
    } catch (err) {
      next(err);
    }
  })();
});

folderRoutes.post('/folders/:folderId/members', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const folder = await requireFolderAccess(user, req.params.folderId);
      requireFolderManager(user, folder);

      if (folder.kind === 'pribadi') {
        throw operationNotSupported('Folder pribadi tidak punya anggota lain.');
      }

      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['userId']);
      const userId = v.requiredText(b.userId, 'userId', 'Pengguna');
      v.throwIfInvalid();

      const target = await usersRepo.findById(userId as string);
      if (!target) throw notFound('Pengguna tidak ditemukan.');
      if (target.deactivatedAt !== null) {
        throw operationNotSupported('Akun itu sudah dinonaktifkan.');
      }

      await foldersRepo.addMember(folder.id, target.id);
      res.json(await foldersRepo.listMembers(folder.id));
    } catch (err) {
      next(err);
    }
  })();
});

/**
 * Mengeluarkan anggota dari folder tim.
 *
 * Tugas yang PIC-nya orang itu TIDAK dihapus dan TIDAK dibiarkan tanpa PIC —
 * PIC berpindah ke admin yang melakukan tindakan ini, dan tugasnya ditandai
 * perlu didelegasikan. Keduanya dalam satu transaksi: kegagalan di tengah akan
 * meninggalkan tugas yang PIC-nya bukan anggota folder lagi, dan itu keadaan
 * yang tidak bisa diperbaiki lewat antarmuka.
 */
folderRoutes.delete('/folders/:folderId/members/:userId', (req, res, next) => {
  void (async () => {
    try {
      const admin = currentUser(req);
      const folder = await requireFolderAccess(admin, req.params.folderId);
      requireFolderManager(admin, folder);

      if (folder.kind === 'pribadi') {
        throw operationNotSupported('Folder pribadi tidak punya anggota lain.');
      }

      // Admin mengeluarkan dirinya sendiri akan memindahkan tugas kepada
      // dirinya sendiri: tidak ada yang berubah, tapi tanda "perlu
      // didelegasikan" menyala tanpa sebab dan menjadi pekerjaan hantu.
      if (req.params.userId === admin.id) {
        throw operationNotSupported(
          'Anda tidak dapat mengeluarkan diri sendiri dari folder tim.',
        );
      }

      const result = await withTransaction(async (client) => {
        const keluar = await foldersRepo.removeMember(folder.id, req.params.userId, client);
        if (!keluar) throw notFound('Orang itu bukan anggota folder ini.');

        const reassigned = await tasksRepo.reassignPicInFolder(
          folder.id,
          req.params.userId,
          admin.id,
          client,
        );
        const members = await foldersRepo.listMembers(folder.id, client);
        return { members, reassignedTaskCount: reassigned } satisfies RemoveMemberResponse;
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  })();
});

// Perhatikan yang tidak ada di berkas ini: DELETE /folders/:folderId.
// Folder tidak dapat dihapus, jadi rutenya memang tidak pernah didaftarkan —
// permintaan penghapusan folder jatuh ke notFoundHandler.
