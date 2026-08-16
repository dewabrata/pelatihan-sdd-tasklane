/**
 * Gagal memuat.
 *
 * Menyebut apa yang gagal dan menyediakan jalan mencoba lagi. Kegagalan tidak
 * pernah ditampilkan sebagai halaman kosong — itu dua keadaan yang berbeda dan
 * pengguna berhak tahu mana yang sedang terjadi.
 */
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-xs rounded-lg border border-error-container bg-error-container p-md">
      <div className="flex items-center gap-xs text-error">
        <span className="material-symbols-outlined text-[20px]">error</span>
        <span className="font-body-md text-body-md font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="font-label-md text-label-md text-on-error-container underline"
        >
          Coba lagi
        </button>
      )}
    </div>
  );
}
