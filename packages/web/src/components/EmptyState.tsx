import { PrimaryButton } from './AppShell';

/**
 * Keadaan kosong.
 *
 * Sengaja menerima pesan yang berbeda-beda: papan folder kosong, "Tugas Saya"
 * kosong, dan arsip kosong punya penyebab berbeda — "buat tugas pertama" akan
 * menyesatkan di dua yang terakhir.
 */
export function EmptyState({
  title,
  hint,
  onAction,
  actionLabel,
}: {
  title: string;
  hint?: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-sm py-xl text-center">
      <span className="material-symbols-outlined text-[32px] text-on-surface-variant opacity-60">
        inbox
      </span>
      <p className="font-body-md text-body-md text-on-surface-variant">{title}</p>
      {hint && <p className="font-label-md text-label-md text-on-surface-variant">{hint}</p>}
      {onAction && actionLabel && (
        <PrimaryButton icon="add" onClick={onAction}>
          {actionLabel}
        </PrimaryButton>
      )}
    </div>
  );
}
