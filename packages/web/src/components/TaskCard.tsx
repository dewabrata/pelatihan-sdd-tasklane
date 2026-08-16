import type { TaskCard as TaskCardData } from '@tasklane/shared';
import { Avatar } from './Avatar';
import { DueDateBadge } from './DueDateBadge';

interface Props {
  task: TaskCardData;
  showFolder?: boolean;
  draggable?: boolean;
  onOpen: (taskId: string) => void;
  onArchive?: (taskId: string) => void;
}

/**
 * Kartu tugas.
 *
 * Kelasnya disalin dari kartu di acuan: latar putih, `border border-[#E2E8F0]`,
 * `rounded-lg p-sm shadow-sm hover:shadow-md`, `cursor-grab`, dan garis kiri
 * `border-l-[4px]`. Kakinya dipisahkan garis `border-t border-[#F1F5F9]` dengan
 * tenggat di kiri dan avatar PIC di kanan.
 *
 * Di acuan, garis kiri menyatakan prioritas dan kaki kartu memuat penghitung
 * waktu kerja. Keduanya di luar lingkup v1, jadi garis kiri dipakai untuk
 * status terlambat dan penghitung waktu tidak ada.
 */
export function TaskCard({ task, showFolder, draggable, onOpen, onArchive }: Props) {
  return (
    <article
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', task.id)}
      onClick={() => onOpen(task.id)}
      className={[
        'cursor-grab rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-sm',
        'shadow-sm transition-shadow hover:shadow-md',
        'border-l-[4px]',
        task.isOverdue ? 'border-l-error' : 'border-l-outline-variant',
      ].join(' ')}
    >
      {(showFolder || task.needsDelegation) && (
        <div className="mb-xs flex items-start justify-between gap-xs">
          {showFolder && task.folderName ? (
            <span className="rounded bg-surface-container px-2 py-0.5 font-label-md text-[10px] uppercase text-on-surface-variant">
              {task.folderName}
            </span>
          ) : (
            <span />
          )}
          {task.needsDelegation && (
            // Tugas warisan orang yang keluar. Tanpa penanda ini ia tercampur
            // dengan pekerjaan admin sendiri, dan tidak ada notifikasi apa pun
            // yang akan memberitahunya.
            <span className="rounded bg-error-container px-2 py-0.5 font-label-md text-[10px] uppercase text-error">
              Perlu delegasi
            </span>
          )}
        </div>
      )}

      <h4 className="mb-1 font-data-tabular text-data-tabular font-medium text-primary">
        {task.title}
      </h4>

      {task.description && (
        <p className="mb-sm line-clamp-2 font-body-md text-label-md text-on-surface-variant">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-sm">
        <DueDateBadge dueAt={task.dueAt} isOverdue={task.isOverdue} />
        <Avatar
          name={task.pic?.name ?? null}
          deactivated={Boolean(task.pic?.deactivatedAt)}
        />
      </div>

      {onArchive && task.status === 'selesai' && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onArchive(task.id);
          }}
          className="mt-sm flex w-full items-center justify-center gap-xs rounded bg-surface-container px-2 py-1 font-label-md text-label-md text-on-surface-variant transition-all hover:bg-surface-container-high"
        >
          <span className="material-symbols-outlined text-[16px]">archive</span>
          Arsipkan
        </button>
      )}
    </article>
  );
}
