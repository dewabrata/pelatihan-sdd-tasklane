import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { API_ERROR_STATUS, type ApiError } from '@tasklane/shared';
import { AppError } from './app-error.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

/** Menempelkan satu pengenal per permintaan, dipakai galat maupun log. */
export const attachRequestId: RequestHandler = (req, _res, next) => {
  req.requestId = randomUUID();
  next();
};

/**
 * Rute yang tidak terdaftar sama sekali — termasuk `DELETE /api/folders/:id`,
 * yang memang sengaja tidak pernah didaftarkan karena folder tidak bisa dihapus.
 * Sampai di sini berarti jawabannya 404, bukan 405.
 */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError('NOT_FOUND', 'Alamat yang Anda tuju tidak ada.'));
};

/**
 * Penangan galat terpusat. SETIAP kegagalan dari SETIAP endpoint melewati sini
 * dan keluar dalam bentuk `ApiError` yang sama.
 *
 * Galat yang tidak dikenali menjadi INTERNAL dengan pesan umum: rinciannya
 * hanya masuk log, tidak pernah ke pengguna. `requestId` yang menghubungkan
 * keduanya.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = req.requestId ?? randomUUID();

  const appError =
    err instanceof AppError
      ? err
      : new AppError('INTERNAL', 'Terjadi kesalahan di sistem. Coba lagi beberapa saat lagi.');

  if (appError.code === 'INTERNAL') {
    console.error(`[tasklane-api] ${requestId}`, err);
  }

  const body: ApiError = {
    error: {
      code: appError.code,
      message: appError.message,
      details: appError.details,
      requestId,
    },
  };

  res.status(API_ERROR_STATUS[appError.code]).json(body);
};
