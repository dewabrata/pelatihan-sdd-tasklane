import type {
  CreateTaskInput,
  Folder,
  Task,
  UpdateTaskInput,
  User,
} from '@tasklane/shared';

async function minta<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!r.ok) {
    const body = await r.json().catch(() => null);
    throw new Error(body?.error?.message ?? 'permintaan gagal');
  }
  return r.status === 204 ? (undefined as T) : ((await r.json()) as T);
}

export const api = {
  folders: () => minta<Folder[]>('/api/folders'),
  users: () => minta<User[]>('/api/users'),
  tasks: (folderId: string) =>
    minta<Task[]>(`/api/folders/${folderId}/tasks`),
  buatTask: (input: CreateTaskInput) =>
    minta<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  ubahTask: (id: string, input: UpdateTaskInput) =>
    minta<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  hapusTask: (id: string) =>
    minta<void>(`/api/tasks/${id}`, { method: 'DELETE' }),
};
