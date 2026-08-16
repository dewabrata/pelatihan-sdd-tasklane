import type { ApiErrorCode, FieldError } from '@tasklane/shared';

/**
 * Satu-satunya cara rute melaporkan kegagalan.
 *
 * Rute melempar AppError; penangan galat terpusat yang mengubahnya menjadi
 * bentuk `ApiError`. Tidak ada rute yang menyusun badan galatnya sendiri —
 * kalau ada, bentuk seragam hanya jadi niat baik.
 */
export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly details: FieldError[] | null;

  constructor(code: ApiErrorCode, message: string, details: FieldError[] | null = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

// Pembantu untuk kegagalan yang paling sering muncul. Pesannya berbahasa
// Indonesia dan layak ditampilkan apa adanya ke pengguna.

export const unauthenticated = (message = 'Anda perlu masuk lebih dulu.') =>
  new AppError('UNAUTHENTICATED', message);

export const tokenExpired = () =>
  new AppError('TOKEN_EXPIRED', 'Sesi Anda sudah berakhir. Silakan masuk kembali.');

export const accountDeactivated = () =>
  new AppError('ACCOUNT_DEACTIVATED', 'Akun Anda sudah dinonaktifkan.');

export const forbidden = (message = 'Anda tidak punya akses ke sumber daya ini.') =>
  new AppError('FORBIDDEN', message);

export const notFound = (message = 'Tidak ditemukan.') =>
  new AppError('NOT_FOUND', message);

export const validationFailed = (details: FieldError[], message = 'Ada isian yang belum benar.') =>
  new AppError('VALIDATION_FAILED', message, details);

export const operationNotSupported = (message: string) =>
  new AppError('OPERATION_NOT_SUPPORTED', message);

export const fileTooLarge = (message: string) => new AppError('FILE_TOO_LARGE', message);
