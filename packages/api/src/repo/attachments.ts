import type { Attachment, AttachmentId, FolderId, TaskId, UserId } from '@tasklane/shared';
import { db, type Db } from '../db/query.js';
import { mapAttachment, type AttachmentRow } from './mappers.js';

/** Semua SQL yang menyentuh tabel `attachments`. */

const COLUMNS =
  'id, task_id, folder_id, file_name, byte_size, mime_type, uploaded_by, uploaded_at';

/**
 * Lampiran beserta folder induknya — lewat tugas bila lampiran tugas, atau
 * langsung bila lampiran folder.
 *
 * Satu kueri untuk keduanya adalah alasan tabelnya digabung: rute unduhan cukup
 * memanggil ini lalu menyerahkan `folderId` ke penjaga izin yang sama. Dua
 * tabel berarti dua jalur, dan dua jalur berarti satu di antaranya suatu saat
 * lupa memanggil penjaga.
 */
export interface AttachmentWithLocation {
  attachment: Attachment;
  folderId: FolderId;
  storedName: string;
}

export async function findWithLocation(
  id: AttachmentId,
  executor?: Db,
): Promise<AttachmentWithLocation | null> {
  const { rows } = await db(executor).query<
    AttachmentRow & { stored_name: string; resolved_folder_id: string }
  >(
    `SELECT a.${COLUMNS.split(', ').join(', a.')},
            a.stored_name,
            COALESCE(a.folder_id, t.folder_id) AS resolved_folder_id
     FROM attachments a
     LEFT JOIN tasks t ON t.id = a.task_id
     WHERE a.id = $1`,
    [id],
  );
  if (!rows[0]) return null;
  return {
    attachment: mapAttachment(rows[0]),
    folderId: rows[0].resolved_folder_id,
    storedName: rows[0].stored_name,
  };
}

export async function listForTask(taskId: TaskId, executor?: Db): Promise<Attachment[]> {
  const { rows } = await db(executor).query<AttachmentRow>(
    `SELECT ${COLUMNS} FROM attachments WHERE task_id = $1 ORDER BY uploaded_at DESC`,
    [taskId],
  );
  return rows.map(mapAttachment);
}

export async function listForFolder(
  folderId: FolderId,
  executor?: Db,
): Promise<Attachment[]> {
  const { rows } = await db(executor).query<AttachmentRow>(
    `SELECT ${COLUMNS} FROM attachments WHERE folder_id = $1 ORDER BY uploaded_at DESC`,
    [folderId],
  );
  return rows.map(mapAttachment);
}

export async function create(
  input: {
    taskId: TaskId | null;
    folderId: FolderId | null;
    fileName: string;
    storedName: string;
    byteSize: number;
    mimeType: string;
    uploadedBy: UserId;
  },
  executor?: Db,
): Promise<Attachment> {
  const { rows } = await db(executor).query<AttachmentRow>(
    `INSERT INTO attachments
       (task_id, folder_id, file_name, stored_name, byte_size, mime_type, uploaded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING ${COLUMNS}`,
    [
      input.taskId,
      input.folderId,
      input.fileName,
      input.storedName,
      input.byteSize,
      input.mimeType,
      input.uploadedBy,
    ],
  );
  return mapAttachment(rows[0]);
}

/** Mengembalikan nama berkas di disk supaya pemanggil bisa membuangnya juga. */
export async function remove(id: AttachmentId, executor?: Db): Promise<string | null> {
  const { rows } = await db(executor).query<{ stored_name: string }>(
    'DELETE FROM attachments WHERE id = $1 RETURNING stored_name',
    [id],
  );
  return rows[0]?.stored_name ?? null;
}

/** Nama berkas milik sebuah tugas — dipakai saat tugas dihapus. */
export async function storedNamesForTask(
  taskId: TaskId,
  executor?: Db,
): Promise<string[]> {
  const { rows } = await db(executor).query<{ stored_name: string }>(
    'SELECT stored_name FROM attachments WHERE task_id = $1',
    [taskId],
  );
  return rows.map((row) => row.stored_name);
}
