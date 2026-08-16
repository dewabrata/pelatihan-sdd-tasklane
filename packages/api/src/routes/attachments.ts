import { Router } from 'express';
import multer from 'multer';
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import {
  ATTACHMENT_FORM_FIELD,
  MAX_ATTACHMENT_BYTES,
  type Attachment,
} from '@tasklane/shared';
import { fileTooLarge, notFound } from '../http/app-error.js';
import { requireAuth, currentUser } from '../http/auth.js';
import { requireFolderAccess } from '../http/folder-access.js';
import { withTransaction } from '../db/query.js';
import * as attachmentsRepo from '../repo/attachments.js';
import * as tasksRepo from '../repo/tasks.js';
import {
  ensureUploadsDir,
  newStoredName,
  removeStoredFiles,
  storedFileExists,
  storedPath,
} from '../storage/files.js';

export const attachmentRoutes = Router();

attachmentRoutes.use(requireAuth);

/**
 * Batas 10 MB ditegakkan sebelum berkas ditulis ke disk.
 *
 * Batas di multer sengaja disetel satu byte DI ATAS batas sebenarnya. Multer
 * memicu limitnya begitu ukuran mencapai angka itu, sehingga berkas yang
 * ukurannya tepat 10 MB akan ikut ditolak — padahal spec menyatakan "10 MB atau
 * kurang" diterima. Batas sebenarnya diperiksa sendiri di bawah.
 *
 * Penyimpanan di memori, jadi tidak ada yang menyentuh disk sampai pemeriksaan
 * ukuran lewat.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ATTACHMENT_BYTES + 1, files: 1 },
});

function assertWithinLimit(file: Express.Multer.File): void {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw fileTooLarge('Ukuran berkas maksimal 10 MB.');
  }
}

const single = upload.single(ATTACHMENT_FORM_FIELD);

/** Menerjemahkan galat multer menjadi bentuk ApiError yang seragam. */
function handleUpload(req: Express.Request, res: Express.Response): Promise<void> {
  return new Promise((resolve, reject) => {
    single(req as never, res as never, (err: unknown) => {
      if (!err) return resolve();
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return reject(fileTooLarge('Ukuran berkas maksimal 10 MB.'));
      }
      reject(err);
    });
  });
}

async function saveUpload(
  file: Express.Multer.File,
  parent: { taskId: string | null; folderId: string | null },
  uploadedBy: string,
): Promise<Attachment> {
  await ensureUploadsDir();
  assertWithinLimit(file);

  const storedName = newStoredName();
  await writeFile(storedPath(storedName), file.buffer);

  try {
    return await attachmentsRepo.create({
      ...parent,
      fileName: file.originalname,
      storedName,
      byteSize: file.size,
      mimeType: file.mimetype || 'application/octet-stream',
      uploadedBy,
    });
  } catch (err) {
    // Baris gagal ditulis — berkasnya ikut dibuang, bukan ditinggal yatim.
    await removeStoredFiles([storedName]);
    throw err;
  }
}

// --- Lampiran tugas ---------------------------------------------------------

attachmentRoutes.get('/tasks/:taskId/attachments', (req, res, next) => {
  void (async () => {
    try {
      const task = await tasksRepo.findById(req.params.taskId);
      if (!task) throw notFound('Tugas tidak ditemukan.');
      await requireFolderAccess(currentUser(req), task.folderId);
      res.json(await attachmentsRepo.listForTask(task.id));
    } catch (err) {
      next(err);
    }
  })();
});

attachmentRoutes.post('/tasks/:taskId/attachments', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const task = await tasksRepo.findById(req.params.taskId);
      if (!task) throw notFound('Tugas tidak ditemukan.');
      // Izin diperiksa SEBELUM berkas diterima, bukan sesudah.
      await requireFolderAccess(user, task.folderId);

      await handleUpload(req, res);
      const file = (req as { file?: Express.Multer.File }).file;
      if (!file) throw notFound('Tidak ada berkas yang dikirim.');

      // Tugas bisa saja dihapus orang lain di sela-sela unggahan; transaksi di
      // bawah membuat yang kalah cepat mendapat 404, bukan lampiran yatim.
      const saved = await withTransaction(async (client) => {
        const masihAda = await tasksRepo.findById(task.id, client);
        if (!masihAda) throw notFound('Tugas tidak ditemukan.');
        return saveUpload(file, { taskId: task.id, folderId: null }, user.id);
      });

      res.status(201).json(saved);
    } catch (err) {
      next(err);
    }
  })();
});

// --- Lampiran folder --------------------------------------------------------

attachmentRoutes.get('/folders/:folderId/attachments', (req, res, next) => {
  void (async () => {
    try {
      const folder = await requireFolderAccess(currentUser(req), req.params.folderId);
      res.json(await attachmentsRepo.listForFolder(folder.id));
    } catch (err) {
      next(err);
    }
  })();
});

attachmentRoutes.post('/folders/:folderId/attachments', (req, res, next) => {
  void (async () => {
    try {
      const user = currentUser(req);
      const folder = await requireFolderAccess(user, req.params.folderId);

      await handleUpload(req, res);
      const file = (req as { file?: Express.Multer.File }).file;
      if (!file) throw notFound('Tidak ada berkas yang dikirim.');

      res.status(201).json(
        await saveUpload(file, { taskId: null, folderId: folder.id }, user.id),
      );
    } catch (err) {
      next(err);
    }
  })();
});

// --- Unduh dan hapus --------------------------------------------------------

/**
 * Satu rute unduh untuk kedua jenis lampiran.
 *
 * Ia menemukan folder induknya — langsung bila lampiran folder, lewat tugas
 * bila lampiran tugas — lalu menyerahkannya ke penjaga izin yang sama. Inilah
 * alasan tabel lampirannya digabung: dua jalur berarti satu di antaranya suatu
 * saat lupa memanggil penjaga.
 */
attachmentRoutes.get('/attachments/:attachmentId/download', (req, res, next) => {
  void (async () => {
    try {
      const found = await attachmentsRepo.findWithLocation(req.params.attachmentId);
      if (!found) throw notFound('Lampiran tidak ditemukan.');
      await requireFolderAccess(currentUser(req), found.folderId);

      // Berkas fisik bisa hilang — terhapus manual, atau gagal saat pemulihan
      // cadangan. Bagi pengguna, berkas yang tidak ada memang tidak ada; ini
      // bukan kerusakan yang perlu ia laporkan.
      if (!(await storedFileExists(found.storedName))) {
        throw notFound('Berkas lampiran tidak ditemukan di penyimpanan.');
      }

      res.setHeader('Content-Type', found.attachment.mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(found.attachment.fileName)}`,
      );
      createReadStream(storedPath(found.storedName)).pipe(res);
    } catch (err) {
      next(err);
    }
  })();
});

attachmentRoutes.delete('/attachments/:attachmentId', (req, res, next) => {
  void (async () => {
    try {
      const found = await attachmentsRepo.findWithLocation(req.params.attachmentId);
      if (!found) throw notFound('Lampiran tidak ditemukan.');
      await requireFolderAccess(currentUser(req), found.folderId);

      const storedName = await attachmentsRepo.remove(found.attachment.id);
      if (storedName) await removeStoredFiles([storedName]);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  })();
});
