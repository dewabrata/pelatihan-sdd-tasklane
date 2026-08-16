import type {
  FolderId,
  IsoDateTime,
  Task,
  TaskCard,
  TaskId,
  TaskStatus,
  UserId,
} from '@tasklane/shared';
import { db, type Db } from '../db/query.js';
import { mapTask, toIso, type TaskRow } from './mappers.js';

/** Semua SQL yang menyentuh tabel `tasks`. */

const COLUMNS =
  'id, folder_id, title, description, pic_id, status, start_at, due_at, ' +
  'archived_at, needs_delegation, created_at, updated_at';

/** Baris tugas beserta data PIC dan nama folder, untuk kartu papan. */
interface TaskCardRow extends TaskRow {
  pic_name: string | null;
  pic_deactivated_at: Date | null;
  folder_name: string;
}

/**
 * `isOverdue` dihitung server (`now()`), bukan peramban.
 *
 * Jam peramban bisa salah atau sengaja diubah, dan tugas yang terlihat
 * terlambat di satu layar tapi tidak di layar lain akan dilaporkan sebagai bug.
 * Perbandingannya `due_at < now()` — tugas yang tenggatnya persis sekarang
 * belum terlambat.
 */
const CARD_SELECT = `
  SELECT t.${COLUMNS.split(', ').join(', t.')},
         u.name AS pic_name,
         u.deactivated_at AS pic_deactivated_at,
         f.name AS folder_name,
         (t.due_at IS NOT NULL AND t.due_at < now() AND t.status <> 'selesai') AS is_overdue
  FROM tasks t
  JOIN folders f ON f.id = t.folder_id
  LEFT JOIN users u ON u.id = t.pic_id
`;

function mapCard(row: TaskCardRow & { is_overdue: boolean }, withFolderName: boolean): TaskCard {
  return {
    ...mapTask(row),
    pic: row.pic_id
      ? {
          id: row.pic_id,
          name: row.pic_name ?? '',
          deactivatedAt: toIso(row.pic_deactivated_at),
        }
      : null,
    isOverdue: row.is_overdue,
    folderName: withFolderName ? row.folder_name : null,
  };
}

export async function findById(id: TaskId, executor?: Db): Promise<Task | null> {
  const { rows } = await db(executor).query<TaskRow>(
    `SELECT ${COLUMNS} FROM tasks WHERE id = $1`,
    [id],
  );
  return rows[0] ? mapTask(rows[0]) : null;
}

export async function findCardById(id: TaskId, executor?: Db): Promise<TaskCard | null> {
  const { rows } = await db(executor).query<TaskCardRow & { is_overdue: boolean }>(
    `${CARD_SELECT} WHERE t.id = $1`,
    [id],
  );
  return rows[0] ? mapCard(rows[0], true) : null;
}

/** Isi papan sebuah folder — tugas terarsip tidak pernah ikut. */
export async function listForBoard(
  folderId: FolderId,
  executor?: Db,
): Promise<TaskCard[]> {
  const { rows } = await db(executor).query<TaskCardRow & { is_overdue: boolean }>(
    `${CARD_SELECT}
     WHERE t.folder_id = $1 AND t.archived_at IS NULL
     ORDER BY t.due_at NULLS LAST, t.created_at`,
    [folderId],
  );
  return rows.map((row) => mapCard(row, false));
}

export async function listArchived(
  folderId: FolderId,
  executor?: Db,
): Promise<TaskCard[]> {
  const { rows } = await db(executor).query<TaskCardRow & { is_overdue: boolean }>(
    `${CARD_SELECT}
     WHERE t.folder_id = $1 AND t.archived_at IS NOT NULL
     ORDER BY t.archived_at DESC`,
    [folderId],
  );
  return rows.map((row) => mapCard(row, false));
}

/**
 * Papan "Tugas Saya": satu kueri, bukan mengambil semua folder lalu menyaring
 * di klien. Aturan "dikeluarkan dari folder → tugas hilang dari Tugas Saya"
 * berlaku dengan sendirinya lewat JOIN ke folder_members.
 */
export async function listMyTasks(userId: UserId, executor?: Db): Promise<TaskCard[]> {
  const { rows } = await db(executor).query<TaskCardRow & { is_overdue: boolean }>(
    `${CARD_SELECT}
     JOIN folder_members m ON m.folder_id = t.folder_id AND m.user_id = $1
     WHERE t.pic_id = $1 AND t.archived_at IS NULL
     ORDER BY t.needs_delegation DESC, t.due_at NULLS LAST, t.created_at`,
    [userId],
  );
  return rows.map((row) => mapCard(row, true));
}

export async function create(
  input: {
    folderId: FolderId;
    title: string;
    description: string | null;
    picId: UserId | null;
    startAt: IsoDateTime | null;
    dueAt: IsoDateTime | null;
  },
  executor?: Db,
): Promise<Task> {
  const { rows } = await db(executor).query<TaskRow>(
    `INSERT INTO tasks (folder_id, title, description, pic_id, start_at, due_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${COLUMNS}`,
    [input.folderId, input.title, input.description, input.picId, input.startAt, input.dueAt],
  );
  return mapTask(rows[0]);
}

/**
 * Pengubahan sebagian. Field yang tidak dikirim tidak ikut berubah — di SQL itu
 * `COALESCE($n, kolom)` tidak cukup, karena `null` juga nilai yang sah untuk
 * "kosongkan". Karena itu tiap field punya penanda "apakah dikirim" sendiri.
 *
 * `folder_id` tidak ada di sini sama sekali: tugas tidak dapat pindah folder.
 */
export async function update(
  id: TaskId,
  patch: {
    title?: string;
    description?: string | null;
    picId?: UserId | null;
    startAt?: IsoDateTime | null;
    dueAt?: IsoDateTime | null;
  },
  executor?: Db,
): Promise<Task | null> {
  const { rows } = await db(executor).query<TaskRow>(
    `UPDATE tasks SET
       title       = CASE WHEN $2::boolean THEN $3::text     ELSE title       END,
       description = CASE WHEN $4::boolean THEN $5::text     ELSE description END,
       pic_id      = CASE WHEN $6::boolean THEN $7::uuid     ELSE pic_id      END,
       start_at    = CASE WHEN $8::boolean THEN $9::timestamptz  ELSE start_at END,
       due_at      = CASE WHEN $10::boolean THEN $11::timestamptz ELSE due_at  END,
       -- Tanda "perlu didelegasikan" hilang begitu PIC benar-benar diganti.
       needs_delegation = CASE WHEN $6::boolean THEN false ELSE needs_delegation END,
       updated_at  = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [
      id,
      patch.title !== undefined, patch.title ?? null,
      patch.description !== undefined, patch.description ?? null,
      patch.picId !== undefined, patch.picId ?? null,
      patch.startAt !== undefined, patch.startAt ?? null,
      patch.dueAt !== undefined, patch.dueAt ?? null,
    ],
  );
  return rows[0] ? mapTask(rows[0]) : null;
}

export async function updateStatus(
  id: TaskId,
  status: TaskStatus,
  executor?: Db,
): Promise<Task | null> {
  const { rows } = await db(executor).query<TaskRow>(
    `UPDATE tasks SET status = $2, updated_at = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id, status],
  );
  return rows[0] ? mapTask(rows[0]) : null;
}

export async function setArchived(
  id: TaskId,
  archived: boolean,
  executor?: Db,
): Promise<Task | null> {
  const { rows } = await db(executor).query<TaskRow>(
    `UPDATE tasks SET archived_at = ${archived ? 'now()' : 'NULL'}, updated_at = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id],
  );
  return rows[0] ? mapTask(rows[0]) : null;
}

export async function remove(id: TaskId, executor?: Db): Promise<boolean> {
  const { rowCount } = await db(executor).query('DELETE FROM tasks WHERE id = $1', [id]);
  return (rowCount ?? 0) > 0;
}

/**
 * Memindahkan PIC seluruh tugas milik seseorang di satu folder kepada admin,
 * dan menandainya perlu didelegasikan.
 *
 * Mengembalikan jumlah tugas yang BELUM terarsip, karena hanya itu yang benar
 * -benar terlihat di papan admin — angka yang menghitung tugas terarsip akan
 * menjanjikan pekerjaan yang tidak akan ia temukan.
 */
export async function reassignPicInFolder(
  folderId: FolderId,
  fromUserId: UserId,
  toUserId: UserId,
  executor?: Db,
): Promise<number> {
  const { rows } = await db(executor).query<{ archived_at: Date | null }>(
    `UPDATE tasks
     SET pic_id = $3, needs_delegation = true, updated_at = now()
     WHERE folder_id = $1 AND pic_id = $2
     RETURNING archived_at`,
    [folderId, fromUserId, toUserId],
  );
  return rows.filter((row) => row.archived_at === null).length;
}
