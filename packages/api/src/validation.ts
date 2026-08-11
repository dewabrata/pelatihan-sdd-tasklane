import { TASK_STATUSES } from '@tasklane/shared';
import type { ErrorCode, TaskStatus } from '@tasklane/shared';
import { folders, users } from './store.js';

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export function validasiJudul(judul: unknown): string {
  if (typeof judul !== 'string' || judul.trim() === '') {
    throw new AppError('VALIDATION_ERROR', 'judul task wajib diisi', 400);
  }
  return judul.trim();
}

export function validasiStatus(status: unknown): TaskStatus {
  if (!TASK_STATUSES.includes(status as TaskStatus)) {
    throw new AppError(
      'VALIDATION_ERROR',
      `status harus salah satu dari: ${TASK_STATUSES.join(', ')}`,
      400
    );
  }
  return status as TaskStatus;
}

export function validasiAssignee(assigneeId: unknown): string | null {
  if (assigneeId === null || assigneeId === undefined) return null;
  if (!users.some((u) => u.id === assigneeId)) {
    throw new AppError('VALIDATION_ERROR', 'assignee bukan anggota tim', 400);
  }
  return assigneeId as string;
}

export function validasiDeadline(
  deadline: unknown,
  hariIni: Date = new Date()
): string | null {
  if (deadline === null || deadline === undefined) return null;
  if (typeof deadline !== 'string' || Number.isNaN(Date.parse(deadline))) {
    throw new AppError('VALIDATION_ERROR', 'format deadline tidak sah', 400);
  }
  const batas = new Date(hariIni.toISOString().slice(0, 10));
  if (new Date(deadline.slice(0, 10)) < batas) {
    throw new AppError(
      'VALIDATION_ERROR',
      'deadline tidak boleh lebih awal dari hari ini',
      400
    );
  }
  return deadline;
}

export function validasiAksesFolder(folderId: unknown, penggunaId: string) {
  const folder = folders.find((f) => f.id === folderId);
  if (!folder) {
    throw new AppError('NOT_FOUND', 'folder tidak ditemukan', 404);
  }
  if (folder.type === 'personal' && folder.ownerId !== penggunaId) {
    throw new AppError('FORBIDDEN', 'folder pribadi milik pengguna lain', 403);
  }
  return folder;
}
