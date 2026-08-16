// Tipe domain TaskLane.
//
// Aturan repo: tipe domain HANYA didefinisikan di packages/shared.
// packages/api dan packages/web mengimpor dari sini — tidak pernah menyalin,
// mendefinisikan ulang, atau membuat versi "mirip" di dalam paketnya sendiri.
//
// Diturunkan dari openspec/changes/tasklane-core/design.md bagian "Model data".

/**
 * Pengenal berupa UUID. Ditulis sebagai alias terpisah supaya bacaan tanda
 * tangan fungsi tetap jelas — `pindahkanPic(taskId, userId)` lebih sulit
 * tertukar daripada `pindahkanPic(string, string)`.
 */
export type UserId = string;
export type FolderId = string;
export type TaskId = string;
export type AttachmentId = string;

/** Waktu ISO-8601 dalam UTC. Konversi ke WIB hanya terjadi di lapisan tampilan. */
export type IsoDateTime = string;

// ---------------------------------------------------------------------------
// Union type
//
// Ketiganya union type, bukan enum runtime dan bukan tabel. Nilainya disimpan
// apa adanya sebagai teks di basis data dengan CHECK constraint, jadi ejaan di
// sini dan ejaan di kolom tidak pernah berbeda.
// ---------------------------------------------------------------------------

export type Role = 'admin' | 'anggota';

export type FolderKind = 'pribadi' | 'tim';

export type TaskStatus = 'belum_dikerjakan' | 'sedang_dikerjakan' | 'selesai';

/** Urutan kolom papan. Tetap, dan tidak dapat diubah pengguna. */
export const TASK_STATUS_ORDER: readonly TaskStatus[] = [
  'belum_dikerjakan',
  'sedang_dikerjakan',
  'selesai',
] as const;

/**
 * Nama yang ditampilkan. Diturunkan dari nilai tersimpan, bukan disimpan —
 * mengganti label di sini tidak menyentuh satu baris pun data.
 */
export const TASK_STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  belum_dikerjakan: 'Belum Dikerjakan',
  sedang_dikerjakan: 'Sedang Dikerjakan',
  selesai: 'Selesai',
};

export const FOLDER_KIND_LABELS: Readonly<Record<FolderKind, string>> = {
  pribadi: 'Folder Pribadi',
  tim: 'Folder Tim',
};

export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  admin: 'Admin',
  anggota: 'Anggota',
};

// ---------------------------------------------------------------------------
// Entitas
// ---------------------------------------------------------------------------

/**
 * Kata sandi sengaja BUKAN field di sini. Hash-nya hidup di kolom basis data
 * dan tidak pernah masuk ke tipe yang dibagi ke web, supaya tidak ada jalan
 * "tidak sengaja" mengirimkannya dalam respons.
 */
export interface User {
  id: UserId;
  email: string;
  name: string;
  role: Role;
  /** Non-null berarti akun nonaktif. Akun tidak pernah dihapus. */
  deactivatedAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

/**
 * Tidak ada parentId — folder rata.
 * Tidak ada deletedAt — folder tidak dapat dihapus, jadi tidak ada penghapusan
 * lunak maupun keras.
 */
export interface Folder {
  id: FolderId;
  name: string;
  /** Tidak dapat diubah setelah folder dibuat. */
  kind: FolderKind;
  /** Pemilik folder pribadi; pembuat folder tim. */
  ownerId: UserId;
  createdAt: IsoDateTime;
}

/**
 * Folder pribadi juga punya tepat satu baris di sini, yaitu pemiliknya sendiri.
 * Dengan begitu satu kueri keanggotaan melayani kedua jenis folder.
 */
export interface FolderMember {
  folderId: FolderId;
  userId: UserId;
  addedAt: IsoDateTime;
}

export interface Task {
  id: TaskId;
  /** Tidak dapat diubah setelah tugas dibuat — tugas tidak pindah folder. */
  folderId: FolderId;
  title: string;
  description: string | null;
  /** Penanggung jawab. Paling banyak satu orang pada satu waktu. */
  picId: UserId | null;
  status: TaskStatus;
  startAt: IsoDateTime | null;
  dueAt: IsoDateTime | null;
  /** Non-null berarti terarsip dan tidak muncul di papan mana pun. */
  archivedAt: IsoDateTime | null;
  /** Tugas warisan orang yang keluar, menunggu didelegasikan admin. */
  needsDelegation: boolean;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

/**
 * Nama berkas di disk sengaja BUKAN field di sini. Ia hanya diketahui lapisan
 * repositori; web tidak pernah menerimanya, sehingga tidak ada tautan yang bisa
 * ditebak dari respons API.
 */
export interface Attachment {
  id: AttachmentId;
  /** Tepat satu dari taskId/folderId terisi — ditegakkan CHECK constraint. */
  taskId: TaskId | null;
  folderId: FolderId | null;
  /** Nama asli dari pengunggah. Hanya metadata, tidak pernah dipakai di disk. */
  fileName: string;
  byteSize: number;
  mimeType: string;
  uploadedBy: UserId;
  uploadedAt: IsoDateTime;
}

/** Batas ukuran satu berkas: 10 MB, ditegakkan sebelum berkas ditulis ke disk. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Panjang minimum kata sandi saat akun dibuat. */
export const MIN_PASSWORD_LENGTH = 8;
