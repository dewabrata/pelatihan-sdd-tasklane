import { API_PREFIX, isApiError, type ApiErrorCode } from '@tasklane/shared';
import { clearToken, readToken } from '../auth/session';

/**
 * Satu-satunya tempat permintaan HTTP dibuat.
 *
 * Karena bentuk galat dari API seragam untuk setiap endpoint, di sini cukup ada
 * SATU penerjemah galat — tidak ada rute yang perlu ditebak bentuknya dari kode
 * status HTTP saja.
 */

export class ApiCallError extends Error {
  readonly code: ApiErrorCode;
  readonly fieldErrors: Record<string, string>;

  constructor(code: ApiErrorCode, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// Alamat API. Dibaca dari variabel build; di pengembangan lokal API jalan di 3001.
const baseUrl =
  (import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ??
  'http://localhost:3001';

async function toError(res: Response): Promise<ApiCallError> {
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // Respons tanpa badan JSON — tetap dilaporkan sebagai galat yang jelas.
  }

  if (!isApiError(payload)) {
    return new ApiCallError('INTERNAL', 'Terjadi kesalahan yang tidak dikenali.');
  }

  const fieldErrors: Record<string, string> = {};
  for (const detail of payload.error.details ?? []) {
    fieldErrors[detail.field] = detail.message;
  }
  return new ApiCallError(payload.error.code, payload.error.message, fieldErrors);
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });

  if (res.ok) {
    return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
  }

  const err = await toError(res);

  // Sesi habis atau akun dinonaktifkan: token dibuang dan pengguna dikembalikan
  // ke halaman masuk. Ini bukan pesan galat yang perlu ia baca.
  if (
    err.code === 'UNAUTHENTICATED' ||
    err.code === 'TOKEN_EXPIRED' ||
    err.code === 'ACCOUNT_DEACTIVATED'
  ) {
    clearToken();
    if (window.location.pathname !== '/masuk') window.location.assign('/masuk');
  }

  throw err;
}

export const api = {
  get: <T>(path: string) => call<T>(path),
  post: <T>(path: string, body?: unknown) =>
    call<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    call<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: (path: string) => call<void>(path, { method: 'DELETE' }),
  upload: <T>(path: string, form: FormData) =>
    call<T>(path, { method: 'POST', body: form }),
  /** Unduhan selalu lewat rute API yang memeriksa izin, bukan berkas statis. */
  downloadUrl: (path: string) => `${baseUrl}${path}`,
};

export { API_PREFIX };
