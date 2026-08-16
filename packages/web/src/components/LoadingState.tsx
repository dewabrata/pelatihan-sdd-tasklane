/**
 * Sedang memuat.
 *
 * Berupa kerangka kolom, bukan halaman putih — papan yang lambat tidak boleh
 * terlihat seperti papan yang benar-benar kosong. Keduanya keadaan yang sangat
 * berbeda bagi pengguna.
 */
export function LoadingState({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="no-scrollbar flex flex-1 items-start gap-lg overflow-hidden p-lg">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="kanban-col flex h-full animate-pulse flex-col rounded-xl bg-surface-container-low/50 p-sm"
        >
          <div className="mb-sm h-4 w-24 rounded bg-surface-container-high" />
          <div className="flex flex-col gap-sm">
            <div className="h-20 rounded-lg bg-surface-container" />
            <div className="h-20 rounded-lg bg-surface-container" />
          </div>
          {i === 0 && (
            <span className="sr-only" role="status">
              {label}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** Versi ringkas untuk daftar dan dialog, bukan papan. */
export function InlineLoading({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-xs py-lg font-body-md text-body-md text-on-surface-variant">
      <span className="material-symbols-outlined animate-spin text-[20px]">progress_activity</span>
      {label}
    </div>
  );
}
