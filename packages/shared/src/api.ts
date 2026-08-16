// Kontrak permintaan dan respons API.
//
// api dan web memakai tipe yang sama persis dari sini. Kalau salah satu
// berubah tanpa yang lain menyesuaikan, `npm run lint` gagal di CI — bukan
// pengguna yang menemukannya di produksi.

import type {
  Attachment,
  Folder,
  FolderId,
  FolderKind,
  IsoDateTime,
  Role,
  Task,
  TaskStatus,
  User,
  UserId,
} from './domain.js';

// ---------------------------------------------------------------------------
// Tipe tampilan — data turunan yang tidak ada di tabel
// ---------------------------------------------------------------------------

/**
 * Ringkasan pengguna untuk kartu dan daftar. E-mail tidak ikut karena tidak
 * diperlukan untuk menampilkan, dan yang tidak dikirim tidak bisa bocor.
 */
export interface UserSummary {
  id: UserId;
  name: string;
  deactivatedAt: IsoDateTime | null;
}

/**
 * Tugas dalam bentuk siap tampil.
 *
 * `isOverdue` diturunkan di server, bukan disimpan dan bukan dihitung peramban:
 * jam peramban bisa salah, dan tugas yang terlihat terlambat di satu layar tapi
 * tidak di layar lain akan dilaporkan sebagai bug.
 */
export interface TaskCard extends Task {
  pic: UserSummary | null;
  isOverdue: boolean;
  /** Hanya terisi di papan "Tugas Saya", tempat kartu berasal dari banyak folder. */
  folderName: string | null;
}

/** Papan dikirim dalam satu permintaan — web tidak pernah memanggil tiga kali. */
export interface BoardView {
  /** Null pada papan "Tugas Saya", yang tidak berasal dari satu folder. */
  folder: Folder | null;
  belumDikerjakan: TaskCard[];
  sedangDikerjakan: TaskCard[];
  selesai: TaskCard[];
}

export interface TaskDetail extends TaskCard {
  attachments: Attachment[];
}

// ---------------------------------------------------------------------------
// Autentikasi dan akun
// ---------------------------------------------------------------------------

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface CreateUserRequest {
  email: string;
  name: string;
  role: Role;
  password: string;
}

// ---------------------------------------------------------------------------
// Folder
// ---------------------------------------------------------------------------

export interface CreateFolderRequest {
  name: string;
  kind: FolderKind;
}

export interface UpdateFolderRequest {
  name: string;
}

export interface AddMemberRequest {
  userId: UserId;
}

/**
 * `reassignedTaskCount` ada supaya antarmuka bisa mengatakan "3 tugas berpindah
 * kepada Anda" alih-alih memindahkannya diam-diam. Tugas terarsip tidak ikut
 * dihitung, supaya angkanya cocok dengan yang benar-benar terlihat di papan.
 */
export interface RemoveMemberResponse {
  members: UserSummary[];
  reassignedTaskCount: number;
}

// ---------------------------------------------------------------------------
// Tugas
// ---------------------------------------------------------------------------

export interface CreateTaskRequest {
  title: string;
  description?: string | null;
  picId?: UserId | null;
  startAt?: IsoDateTime | null;
  dueAt?: IsoDateTime | null;
}

/**
 * Perhatikan yang TIDAK ada di sini: `folderId`.
 *
 * Ketiadaannya adalah kontraknya — tugas tidak dapat dipindah folder. Bila
 * `folderId` tetap dikirim, permintaan ditolak, bukan diabaikan diam-diam.
 *
 * Field yang tidak dikirim berarti "jangan diubah"; mengirim `null` secara
 * eksplisit berarti "kosongkan". Perbedaan ini ditegaskan karena keduanya mudah
 * tertukar dan akibatnya senyap.
 */
export interface UpdateTaskRequest {
  title?: string;
  description?: string | null;
  picId?: UserId | null;
  startAt?: IsoDateTime | null;
  dueAt?: IsoDateTime | null;
}

export interface UpdateStatusRequest {
  status: TaskStatus;
}

// ---------------------------------------------------------------------------
// Lampiran
// ---------------------------------------------------------------------------

/** Lampiran diunggah sebagai multipart/form-data dengan nama field ini. */
export const ATTACHMENT_FORM_FIELD = 'file';

// ---------------------------------------------------------------------------
// Rute
//
// Dikumpulkan di sini supaya web tidak pernah merangkai URL dari potongan
// string yang tersebar — satu salah ketik jadi galat tipe, bukan 404 saat
// dijalankan.
// ---------------------------------------------------------------------------

export const API_PREFIX = '/api';

export const ApiRoutes = {
  login: () => `${API_PREFIX}/auth/login`,
  me: () => `${API_PREFIX}/me`,
  users: () => `${API_PREFIX}/users`,
  deactivateUser: (userId: UserId) => `${API_PREFIX}/users/${userId}/deactivate`,

  folders: () => `${API_PREFIX}/folders`,
  folder: (folderId: FolderId) => `${API_PREFIX}/folders/${folderId}`,
  folderMembers: (folderId: FolderId) => `${API_PREFIX}/folders/${folderId}/members`,
  folderMember: (folderId: FolderId, userId: UserId) =>
    `${API_PREFIX}/folders/${folderId}/members/${userId}`,

  board: (folderId: FolderId) => `${API_PREFIX}/folders/${folderId}/board`,
  archive: (folderId: FolderId) => `${API_PREFIX}/folders/${folderId}/archive`,
  myTasks: () => `${API_PREFIX}/my-tasks`,

  folderTasks: (folderId: FolderId) => `${API_PREFIX}/folders/${folderId}/tasks`,
  task: (taskId: string) => `${API_PREFIX}/tasks/${taskId}`,
  taskStatus: (taskId: string) => `${API_PREFIX}/tasks/${taskId}/status`,
  taskArchive: (taskId: string) => `${API_PREFIX}/tasks/${taskId}/archive`,
  taskUnarchive: (taskId: string) => `${API_PREFIX}/tasks/${taskId}/unarchive`,

  taskAttachments: (taskId: string) => `${API_PREFIX}/tasks/${taskId}/attachments`,
  folderAttachments: (folderId: FolderId) =>
    `${API_PREFIX}/folders/${folderId}/attachments`,
  attachment: (attachmentId: string) => `${API_PREFIX}/attachments/${attachmentId}`,
  attachmentDownload: (attachmentId: string) =>
    `${API_PREFIX}/attachments/${attachmentId}/download`,
} as const;
