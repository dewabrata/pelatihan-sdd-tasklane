import type { Folder, Task, User } from '@tasklane/shared';

// Penyimpanan di memori. Cukup untuk v1 sesuai design.md.
// Kalau proses API mati, data kembali ke keadaan awal.

export const users: User[] = [
  { id: 'u1', name: 'Rani' },
  { id: 'u2', name: 'Bayu' },
  { id: 'u3', name: 'Sinta' },
];

export const folders: Folder[] = [
  { id: 'f-personal-u1', name: 'Pribadi Rani', type: 'personal', ownerId: 'u1' },
  { id: 'f-shared', name: 'Tim Produk', type: 'shared', ownerId: 'u1' },
];

export const tasks: Task[] = [
  {
    id: 't1',
    folderId: 'f-shared',
    title: 'Susun ulang halaman laporan',
    description: null,
    assigneeId: 'u2',
    deadline: null,
    status: 'doing',
    createdAt: '2026-08-10T02:00:00.000Z',
    updatedAt: '2026-08-10T02:00:00.000Z',
  },
  {
    id: 't2',
    folderId: 'f-shared',
    title: 'Perbaiki filter tanggal di export',
    description: null,
    assigneeId: null,
    deadline: null,
    status: 'todo',
    createdAt: '2026-08-10T02:05:00.000Z',
    updatedAt: '2026-08-10T02:05:00.000Z',
  },
  {
    id: 't3',
    folderId: 'f-personal-u1',
    title: 'Baca ulang kontrak klien',
    description: null,
    assigneeId: 'u1',
    deadline: null,
    status: 'done',
    createdAt: '2026-08-09T01:00:00.000Z',
    updatedAt: '2026-08-11T03:00:00.000Z',
  },
];

let counter = tasks.length;
export function nextTaskId(): string {
  counter += 1;
  return `t${counter}`;
}

// Pengguna yang sedang aktif. Login belum ada di v1 — ini salah satu
// pertanyaan yang masih menunggu jawaban klien.
export const CURRENT_USER_ID = 'u1';
