/**
 * Satu-satunya tempat UTC diubah menjadi WIB.
 *
 * Konversi waktu yang tersebar di banyak komponen adalah cara termudah
 * menghasilkan tenggat yang tampil berbeda di dua tempat pada halaman yang sama.
 */

const ZONA = 'Asia/Jakarta';

const tanggalJam = new Intl.DateTimeFormat('id-ID', {
  timeZone: ZONA,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const tanggalJamSingkat = new Intl.DateTimeFormat('id-ID', {
  timeZone: ZONA,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** Tenggat di kartu: tanggal DAN jam, karena klien memintanya sampai ke jam. */
export function formatTenggat(iso: string | null): string | null {
  if (!iso) return null;
  return `${tanggalJamSingkat.format(new Date(iso))} WIB`;
}

export function formatLengkap(iso: string | null): string | null {
  if (!iso) return null;
  return `${tanggalJam.format(new Date(iso))} WIB`;
}

/** Nilai untuk <input type="datetime-local">, yang selalu memakai jam lokal. */
export function toInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromInputValue(value: string): string | null {
  if (!value) return null;
  return new Date(value).toISOString();
}
