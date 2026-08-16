import type { FieldError } from '@tasklane/shared';
import { validationFailed } from './app-error.js';

/**
 * Pengumpul galat validasi.
 *
 * Semua field diperiksa dulu, baru dilaporkan sekali — bukan berhenti di galat
 * pertama. Pengguna yang salah mengisi tiga kolom tidak perlu mencobanya tiga
 * kali untuk tahu ketiganya salah.
 */
export class Validator {
  private readonly errors: FieldError[] = [];

  add(field: string, message: string): void {
    this.errors.push({ field, message });
  }

  /** Menolak field yang memang tidak ada di kontrak, bukan mengabaikannya. */
  rejectUnknown(body: Record<string, unknown>, allowed: readonly string[]): void {
    for (const key of Object.keys(body)) {
      if (!allowed.includes(key)) {
        this.add(key, `Field "${key}" tidak dikenali pada permintaan ini.`);
      }
    }
  }

  requiredText(value: unknown, field: string, label: string): string | null {
    if (typeof value !== 'string' || value.trim() === '') {
      this.add(field, `${label} wajib diisi.`);
      return null;
    }
    return value.trim();
  }

  optionalText(value: unknown, field: string, label: string): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      this.add(field, `${label} harus berupa teks.`);
      return undefined;
    }
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  /**
   * Titik waktu ISO-8601. Disimpan UTC; konversi ke WIB hanya di tampilan.
   */
  optionalDateTime(value: unknown, field: string, label: string): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
      this.add(field, `${label} bukan tanggal dan waktu yang sah.`);
      return undefined;
    }
    return new Date(value).toISOString();
  }

  oneOf<T extends string>(
    value: unknown,
    allowed: readonly T[],
    field: string,
    label: string,
  ): T | null {
    if (typeof value !== 'string' || !allowed.includes(value as T)) {
      this.add(field, `${label} harus salah satu dari: ${allowed.join(', ')}.`);
      return null;
    }
    return value as T;
  }

  optionalId(value: unknown, field: string, label: string): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string' || value.trim() === '') {
      this.add(field, `${label} tidak sah.`);
      return undefined;
    }
    return value;
  }

  get hasErrors(): boolean {
    return this.errors.length > 0;
  }

  /** Melempar bila ada galat. Rute tidak pernah menyusun badan galat sendiri. */
  throwIfInvalid(): void {
    if (this.hasErrors) throw validationFailed(this.errors);
  }
}

export function body(req: { body?: unknown }): Record<string, unknown> {
  return typeof req.body === 'object' && req.body !== null
    ? (req.body as Record<string, unknown>)
    : {};
}
