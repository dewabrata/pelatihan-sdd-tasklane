import { Router } from 'express';
import { TASK_STATUS_ORDER, type TaskDetail, type TaskStatus } from '@tasklane/shared';
import { AppError, notFound, operationNotSupported } from '../http/app-error.js';
import { requireAuth, currentUser } from '../http/auth.js';
import { requireFolderAccess } from '../http/folder-access.js';
import { Validator, body } from '../http/validate.js';
import { withTransaction } from '../db/query.js';
import * as attachmentsRepo from '../repo/attachments.js';
import * as foldersRepo from '../repo/folders.js';
import * as tasksRepo from '../repo/tasks.js';
import * as usersRepo from '../repo/users.js';
import { removeStoredFiles } from '../storage/files.js';

export const taskRoutes = Router();

taskRoutes.use(requireAuth);

/**
 * PIC harus anggota folder tugas itu, dan akunnya harus aktif.
 *
 * Dipanggil setiap kali picId disentuh — saat membuat maupun mengubah tugas.
 * Tanpa ini, tugas bisa ditugaskan kepada orang yang tidak akan pernah
 * melihatnya, dan itu kegagalan yang tidak menimbulkan galat apa pun.
 */
async function assertPicEligible(folderId: string, picId: string): Promise<void> {
  const pic = await usersRepo.findById(picId);
  if (!pic) throw new AppError('PIC_NOT_MEMBER', 'Orang itu tidak ditemukan.');
  if (pic.deactivatedAt !== null) {
    throw new AppError('PIC_DEACTIVATED', 'Akun itu sudah dinonaktifkan.');
  }
  if (!(await foldersRepo.isMember(folderId, picId))) {
    throw new AppError('PIC_NOT_MEMBER', 'PIC harus anggota folder ini.');
  }
}

/** Menemukan tugas sekaligus memastikan pemanggil berhak menyentuhnya. */
async function requireTask(req: Express.Request, taskId: string) {
  const task = await tasksRepo.findById(taskId);
  // Tugas yang tidak ada dan tugas di folder yang bukan haknya harus tidak
  // dapat dibedakan, jadi keduanya lewat penjaga folder yang sama.
  if (!task) throw notFound('Tugas tidak ditemukan.');
  await requireFolderAccess(currentUser(req), task.folderId);
  return task;
}

taskRoutes.post('/folders/:folderId/tasks', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const folder = await requireFolderAccess(user, req.params.folderId);

      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['title', 'description', 'picId', 'startAt', 'dueAt']);
      const title = v.requiredText(b.title, 'title', 'Judul tugas');
      const description = v.optionalText(b.description, 'description', 'Deskripsi');
      const picId = v.optionalId(b.picId, 'picId', 'PIC');
      const startAt = v.optionalDateTime(b.startAt, 'startAt', 'Tanggal mulai');
      const dueAt = v.optionalDateTime(b.dueAt, 'dueAt', 'Tenggat');

      if (startAt && dueAt && startAt > dueAt) {
        v.add('startAt', 'Tanggal mulai tidak boleh melewati tenggat.');
      }
      v.throwIfInvalid();

      if (picId) await assertPicEligible(folder.id, picId);

      const task = await tasksRepo.create({
        folderId: folder.id,
        title: title as string,
        description: description ?? null,
        picId: picId ?? null,
        startAt: startAt ?? null,
        dueAt: dueAt ?? null,
      });
      res.status(201).json(task);
    } catch (err) {
      next(err);
    }
  })();
});

taskRoutes.get('/tasks/:taskId', (req, res, next) => {
  void (async () => {
    try {
      await requireTask(req, req.params.taskId);
      const card = await tasksRepo.findCardById(req.params.taskId);
      if (!card) throw notFound('Tugas tidak ditemukan.');

      const detail: TaskDetail = {
        ...card,
        attachments: await attachmentsRepo.listForTask(card.id),
      };
      res.json(detail);
    } catch (err) {
      next(err);
    }
  })();
});

/**
 * Mengubah isi tugas.
 *
 * `folderId` sengaja ditolak, bukan diabaikan: mengabaikannya diam-diam berarti
 * pengguna mengira tugasnya sudah pindah padahal tidak.
 */
taskRoutes.patch('/tasks/:taskId', (req, res, next) => {
  void (async () => {
    try {
      const task = await requireTask(req, req.params.taskId);

      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['title', 'description', 'picId', 'startAt', 'dueAt']);
      if ('folderId' in b || 'folder_id' in b) {
        throw operationNotSupported('Tugas tidak dapat dipindahkan antar folder.');
      }

      const patch: Parameters<typeof tasksRepo.update>[1] = {};
      if ('title' in b) {
        const title = v.requiredText(b.title, 'title', 'Judul tugas');
        if (title) patch.title = title;
      }
      if ('description' in b) {
        patch.description = v.optionalText(b.description, 'description', 'Deskripsi') ?? null;
      }
      if ('picId' in b) {
        patch.picId = v.optionalId(b.picId, 'picId', 'PIC') ?? null;
      }
      if ('startAt' in b) {
        patch.startAt = v.optionalDateTime(b.startAt, 'startAt', 'Tanggal mulai') ?? null;
      }
      if ('dueAt' in b) {
        patch.dueAt = v.optionalDateTime(b.dueAt, 'dueAt', 'Tenggat') ?? null;
      }

      // Dibandingkan terhadap nilai akhir, bukan hanya yang dikirim: mengubah
      // salah satu saja tetap bisa membuat urutannya terbalik.
      const startAkhir = patch.startAt !== undefined ? patch.startAt : task.startAt;
      const dueAkhir = patch.dueAt !== undefined ? patch.dueAt : task.dueAt;
      if (startAkhir && dueAkhir && startAkhir > dueAkhir) {
        v.add('startAt', 'Tanggal mulai tidak boleh melewati tenggat.');
      }
      v.throwIfInvalid();

      if (patch.picId) await assertPicEligible(task.folderId, patch.picId);

      res.json(await tasksRepo.update(task.id, patch));
    } catch (err) {
      next(err);
    }
  })();
});

taskRoutes.patch('/tasks/:taskId/status', (req, res, next) => {
  void (async () => {
    try {
      const task = await requireTask(req, req.params.taskId);

      const b = body(req);
      const v = new Validator();
      v.rejectUnknown(b, ['status']);
      const status = v.oneOf(b.status, TASK_STATUS_ORDER, 'status', 'Status');
      v.throwIfInvalid();

      // Perpindahan bebas ke segala arah, termasuk mundur — tidak ada aturan
      // alur kerja. Satu-satunya batasan: tugas terarsip tidak di papan.
      if (task.archivedAt !== null) {
        throw operationNotSupported(
          'Tugas ini ada di arsip. Kembalikan ke papan dulu sebelum mengubah statusnya.',
        );
      }

      res.json(await tasksRepo.updateStatus(task.id, status as TaskStatus));
    } catch (err) {
      next(err);
    }
  })();
});

/** Hanya tugas berstatus "selesai" yang dapat diarsipkan. */
taskRoutes.post('/tasks/:taskId/archive', (req, res, next) => {
  void (async () => {
    try {
      const task = await requireTask(req, req.params.taskId);

      if (task.status !== 'selesai') {
        throw new AppError(
          'TASK_NOT_COMPLETED',
          'Hanya tugas yang sudah selesai yang dapat diarsipkan.',
        );
      }
      if (task.archivedAt !== null) {
        res.json(task);
        return;
      }
      res.json(await tasksRepo.setArchived(task.id, true));
    } catch (err) {
      next(err);
    }
  })();
});

taskRoutes.post('/tasks/:taskId/unarchive', (req, res, next) => {
  void (async () => {
    try {
      const task = await requireTask(req, req.params.taskId);
      res.json(await tasksRepo.setArchived(task.id, false));
    } catch (err) {
      next(err);
    }
  })();
});

/**
 * Menghapus tugas beserta lampirannya. Permanen — tidak ada tempat sampah.
 *
 * Baris dan berkas fisik dibuang bersama: baris terhapus tanpa berkasnya
 * meninggalkan sampah di disk yang tidak akan pernah ada yang menemukannya.
 */
taskRoutes.delete('/tasks/:taskId', (req, res, next) => {
  void (async () => {
    try {
      const task = await requireTask(req, req.params.taskId);

      const storedNames = await withTransaction(async (client) => {
        const names = await attachmentsRepo.storedNamesForTask(task.id, client);
        await tasksRepo.remove(task.id, client);
        return names;
      });

      await removeStoredFiles(storedNames);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  })();
});
