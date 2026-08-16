import { useRef, useState } from 'react';
import { ApiRoutes, MAX_ATTACHMENT_BYTES, type Attachment } from '@tasklane/shared';
import { api, ApiCallError } from '../api/client';
import { formatLengkap } from '../format/datetime';
import { ErrorState } from './ErrorState';

interface Props {
  judul: string;
  daftar: Attachment[];
  onUnggah: (file: File) => Promise<void>;
  onHapus: (attachmentId: string) => Promise<void>;
}

function ukuran(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Panel lampiran. Dipakai dua kali: pada dialog tugas dan pada halaman folder —
 * karena lampiran bisa menempel pada keduanya.
 *
 * Unduhan selalu lewat rute API yang memeriksa izin lebih dulu; direktori
 * uploads/ tidak pernah disajikan sebagai berkas statis.
 */
export function AttachmentPanel({ judul, daftar, onUnggah, onHapus }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function pilih(file: File | undefined) {
    if (!file) return;
    setGalat(null);

    // Ditolak sebelum terkirim, bukan dibiarkan terunggah lalu gagal di server.
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setGalat('Ukuran berkas maksimal 10 MB.');
      return;
    }

    setSibuk(true);
    try {
      await onUnggah(file);
    } catch (err) {
      setGalat(err instanceof ApiCallError ? err.message : 'Gagal mengunggah berkas.');
    } finally {
      setSibuk(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <section className="mt-lg">
      <div className="mb-sm flex items-center justify-between">
        <h3 className="text-label-md uppercase text-on-surface-variant">{judul}</h3>
        <button
          type="button"
          disabled={sibuk}
          onClick={() => input.current?.click()}
          className="flex items-center gap-1 rounded border border-outline-variant px-2 py-1 text-label-md text-on-surface-variant disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[16px]">upload_file</span>
          {sibuk ? 'Mengunggah…' : 'Unggah'}
        </button>
        <input
          ref={input}
          type="file"
          hidden
          onChange={(e) => void pilih(e.target.files?.[0])}
        />
      </div>

      {galat && <div className="mb-sm"><ErrorState message={galat} /></div>}

      {daftar.length === 0 ? (
        <p className="text-label-md text-on-surface-variant">Belum ada lampiran.</p>
      ) : (
        <ul className="flex flex-col gap-xs">
          {daftar.map((a) => (
            <li
              key={a.id}
              className="flex items-center justify-between rounded border border-outline-variant p-xs"
            >
              <div className="min-w-0">
                <a
                  href={api.downloadUrl(ApiRoutes.attachmentDownload(a.id))}
                  className="block truncate text-body-md text-secondary hover:underline"
                >
                  {a.fileName}
                </a>
                <span className="text-label-md text-on-surface-variant">
                  {ukuran(a.byteSize)} · {formatLengkap(a.uploadedAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void onHapus(a.id)}
                className="material-symbols-outlined shrink-0 text-[16px] text-on-surface-variant hover:text-error"
                aria-label={`Hapus ${a.fileName}`}
              >
                delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
