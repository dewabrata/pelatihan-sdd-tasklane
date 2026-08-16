import type {
  Attachment,
  Folder,
  FolderKind,
  IsoDateTime,
  Role,
  Task,
  TaskStatus,
  User,
  UserSummary,
} from '@tasklane/shared';

/**
 * Pemetaan baris basis data (snake_case, Date) ke tipe domain (camelCase, ISO).
 *
 * Ini satu-satunya tempat kedua bentuk itu bertemu. Rute tidak pernah melihat
 * nama kolom, dan repositori tidak pernah mengembalikan baris mentah.
 */

export function toIso(value: Date | string | null): IsoDateTime | null {
  if (value === null) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toIsoRequired(value: Date | string): IsoDateTime {
  return toIso(value) as IsoDateTime;
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  deactivated_at: Date | null;
  created_at: Date;
}

/** Baris dengan hash. Dipakai hanya saat memverifikasi kata sandi. */
export interface UserWithHashRow extends UserRow {
  password_hash: string;
}

export function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role as Role,
    deactivatedAt: toIso(row.deactivated_at),
    createdAt: toIsoRequired(row.created_at),
  };
}

export function mapUserSummary(row: Pick<UserRow, 'id' | 'name' | 'deactivated_at'>): UserSummary {
  return {
    id: row.id,
    name: row.name,
    deactivatedAt: toIso(row.deactivated_at),
  };
}

export interface FolderRow {
  id: string;
  name: string;
  kind: string;
  owner_id: string;
  created_at: Date;
}

export function mapFolder(row: FolderRow): Folder {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind as FolderKind,
    ownerId: row.owner_id,
    createdAt: toIsoRequired(row.created_at),
  };
}

export interface TaskRow {
  id: string;
  folder_id: string;
  title: string;
  description: string | null;
  pic_id: string | null;
  status: string;
  start_at: Date | null;
  due_at: Date | null;
  archived_at: Date | null;
  needs_delegation: boolean;
  created_at: Date;
  updated_at: Date;
}

export function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    folderId: row.folder_id,
    title: row.title,
    description: row.description,
    picId: row.pic_id,
    status: row.status as TaskStatus,
    startAt: toIso(row.start_at),
    dueAt: toIso(row.due_at),
    archivedAt: toIso(row.archived_at),
    needsDelegation: row.needs_delegation,
    createdAt: toIsoRequired(row.created_at),
    updatedAt: toIsoRequired(row.updated_at),
  };
}

export interface AttachmentRow {
  id: string;
  task_id: string | null;
  folder_id: string | null;
  file_name: string;
  byte_size: string | number;
  mime_type: string;
  uploaded_by: string;
  uploaded_at: Date;
}

/**
 * `stored_name` sengaja tidak ikut dipetakan. Nama berkas di disk tidak pernah
 * keluar lewat API — yang tidak dikirim tidak bisa ditebak.
 */
export function mapAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    taskId: row.task_id,
    folderId: row.folder_id,
    fileName: row.file_name,
    // bigint dikembalikan pg sebagai string supaya tidak kehilangan presisi.
    byteSize: Number(row.byte_size),
    mimeType: row.mime_type,
    uploadedBy: row.uploaded_by,
    uploadedAt: toIsoRequired(row.uploaded_at),
  };
}
