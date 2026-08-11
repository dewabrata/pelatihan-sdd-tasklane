// packages/shared/src/index.ts
//
// Kontrak tipe bersama antara API dan Web.
// ATURAN: tipe domain HANYA didefinisikan di sini. Jangan pernah disalin
// ke packages/api atau packages/web.

export type TaskStatus = 'todo' | 'doing' | 'done';
export type FolderType = 'personal' | 'shared';

export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'doing', 'done'];

export interface Folder {
  id: string;
  name: string;
  type: FolderType;
  ownerId: string;
}

export interface Task {
  id: string;
  folderId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  deadline: string | null; // ISO 8601, tanggal saja
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
}

export type ErrorCode = 'VALIDATION_ERROR' | 'NOT_FOUND' | 'FORBIDDEN';

export interface ApiError {
  error: {
    code: ErrorCode;
    message: string;
  };
}

export type CreateTaskInput = Pick<Task, 'folderId' | 'title'> &
  Partial<Pick<Task, 'description' | 'assigneeId' | 'deadline' | 'status'>>;

export type UpdateTaskInput = Partial<
  Pick<Task, 'title' | 'description' | 'assigneeId' | 'deadline' | 'status' | 'folderId'>
>;
