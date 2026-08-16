import { formatTenggat } from '../format/datetime';

/**
 * Tenggat pada kartu, lengkap dengan jamnya.
 *
 * Kalau tenggatnya lewat, penandanya BUKAN warna saja: ikonnya ikut berubah,
 * supaya tetap terbaca oleh pengguna yang sulit membedakan warna. Ini
 * satu-satunya akibat dari tenggat yang lewat — kartu tidak berpindah, status
 * tidak berubah, dan tidak ada pemberitahuan.
 */
export function DueDateBadge({ dueAt, isOverdue }: { dueAt: string | null; isOverdue: boolean }) {
  const tenggat = formatTenggat(dueAt);

  if (!tenggat) {
    return (
      <span className="flex items-center gap-xs font-label-md text-label-md text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px]">schedule</span>
        Tanpa tenggat
      </span>
    );
  }

  return (
    <span
      className={[
        'flex items-center gap-xs rounded px-1 font-label-md text-label-md',
        isOverdue ? 'bg-error-container text-error' : 'text-on-surface-variant',
      ].join(' ')}
    >
      <span className="material-symbols-outlined text-[16px]">
        {isOverdue ? 'event_busy' : 'schedule'}
      </span>
      {tenggat}
    </span>
  );
}
