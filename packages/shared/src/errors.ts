// Kontrak galat TaskLane.
//
// SETIAP kegagalan dari SETIAP endpoint mengembalikan bentuk yang sama.
// Konsekuensi yang membuat aturan ini sepadan: web hanya perlu satu penerjemah
// galat, dan tidak pernah menebak bentuk dari kode status HTTP saja.
//
// Bila suatu saat ada endpoint yang mengembalikan bentuk lain, itu cacat —
// bukan gaya yang berbeda.

/**
 * Union tertutup. Web boleh bercabang atas nilainya, jadi kode di luar daftar
 * ini tidak pernah dikirim.
 */
export type ApiErrorCode =
  /** Token tidak ada atau tidak sah. */
  | 'UNAUTHENTICATED'
  /** Token lewat masa berlakunya. Dipisah supaya web bisa membedakan
   *  "belum masuk" dari "sesi habis" saat menyusun pesan. */
  | 'TOKEN_EXPIRED'
  /** Token masih sah tapi akunnya sudah dinonaktifkan. */
  | 'ACCOUNT_DEACTIVATED'
  /** Terautentikasi, tapi bukan anggota folder tim atau bukan admin. */
  | 'FORBIDDEN'
  /** Tidak ada — atau ada tapi keberadaannya tidak boleh dikonfirmasi. */
  | 'NOT_FOUND'
  /** Bentuk permintaan salah. `details` selalu terisi. */
  | 'VALIDATION_FAILED'
  /** Membuat akun dengan e-mail yang sudah terdaftar. */
  | 'EMAIL_TAKEN'
  /** PIC yang ditetapkan bukan anggota folder tugas itu. */
  | 'PIC_NOT_MEMBER'
  /** PIC yang ditetapkan akunnya sudah nonaktif. */
  | 'PIC_DEACTIVATED'
  /** Mengarsipkan tugas yang statusnya belum "selesai". */
  | 'TASK_NOT_COMPLETED'
  /** Operasi yang memang tidak pernah ada: memindahkan tugas antar folder,
   *  menghapus folder, admin mengeluarkan dirinya sendiri, menonaktifkan
   *  admin aktif terakhir. */
  | 'OPERATION_NOT_SUPPORTED'
  /** Berkas melebihi batas. Ditegakkan sebelum berkas ditulis ke disk. */
  | 'FILE_TOO_LARGE'
  /** Segala yang tidak terduga. Pesannya umum; rinciannya hanya masuk log. */
  | 'INTERNAL';

/** Galat pada satu field. Satu-satunya tempat galat per field muncul. */
export interface FieldError {
  field: string;
  message: string;
}

export interface ApiErrorDetail {
  code: ApiErrorCode;
  /** Bahasa Indonesia, layak ditampilkan apa adanya ke pengguna. */
  message: string;
  /** Hanya terisi untuk kegagalan validasi. */
  details: FieldError[] | null;
  /** Untuk mencocokkan dengan log server. */
  requestId: string;
}

/** Badan respons untuk setiap kegagalan, dari endpoint mana pun. */
export interface ApiError {
  error: ApiErrorDetail;
}

/**
 * Pemetaan kode galat ke status HTTP. Ada di shared supaya api dan web memakai
 * pemetaan yang sama persis, bukan dua tabel yang perlahan menyimpang.
 */
export const API_ERROR_STATUS: Readonly<Record<ApiErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  TOKEN_EXPIRED: 401,
  ACCOUNT_DEACTIVATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 422,
  EMAIL_TAKEN: 409,
  PIC_NOT_MEMBER: 422,
  PIC_DEACTIVATED: 422,
  TASK_NOT_COMPLETED: 409,
  OPERATION_NOT_SUPPORTED: 409,
  FILE_TOO_LARGE: 413,
  INTERNAL: 500,
};

/** Penjaga tipe supaya web bisa memastikan badan galat sebelum membacanya. */
export function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = (value as { error?: unknown }).error;
  if (typeof candidate !== 'object' || candidate === null) return false;
  const detail = candidate as Partial<ApiErrorDetail>;
  return typeof detail.code === 'string' && typeof detail.message === 'string';
}
