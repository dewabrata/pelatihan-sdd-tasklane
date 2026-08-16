import { SecondaryButton } from './AppShell';
import { Overlay } from './DialogShell';

/**
 * Konfirmasi tindakan merusak.
 *
 * Dipakai untuk penghapusan, yang bersifat permanen dan tanpa tempat sampah —
 * jadi pesannya menyebut apa saja yang ikut terbuang, bukan sekadar "Anda yakin?".
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Hapus',
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Overlay>
      <h3 className="mb-xs font-headline-md text-headline-md text-primary">{title}</h3>
      <p className="mb-lg font-body-md text-body-md text-on-surface-variant">{message}</p>
      <div className="flex justify-end gap-xs">
        <SecondaryButton onClick={onCancel}>Batal</SecondaryButton>
        <button
          type="button"
          onClick={onConfirm}
          className="flex items-center gap-xs rounded-lg bg-error px-md py-xs font-label-md text-label-md text-on-error transition-all hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[16px]">delete</span>
          {confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
