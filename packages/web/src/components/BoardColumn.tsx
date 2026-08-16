import type { TaskCard as TaskCardData, TaskStatus } from '@tasklane/shared';
import { TaskCard } from './TaskCard';

interface Props {
  status: TaskStatus;
  label: string;
  tasks: TaskCardData[];
  showFolder?: boolean;
  onOpenTask: (taskId: string) => void;
  onDropTask?: (taskId: string, status: TaskStatus) => void;
  onArchive?: (taskId: string) => void;
  onAddTask?: () => void;
}

/**
 * Satu kolom papan.
 *
 * Kelasnya disalin dari `.kanban-col` di acuan: wadah `rounded-xl` berlatar
 * `bg-surface-container-low/50`, padding `sm`, tinggi penuh, dan lebar dikunci
 * 320px lewat kelas `.kanban-col` di style.css. Isinya bergulir sendiri tanpa
 * memperlihatkan batang gulir.
 */
export function BoardColumn({
  status,
  label,
  tasks,
  showFolder,
  onOpenTask,
  onDropTask,
  onArchive,
  onAddTask,
}: Props) {
  return (
    <section
      onDragOver={(e) => onDropTask && e.preventDefault()}
      onDrop={(e) => {
        if (!onDropTask) return;
        const taskId = e.dataTransfer.getData('text/plain');
        if (taskId) onDropTask(taskId, status);
      }}
      className="kanban-col flex h-full flex-col rounded-xl bg-surface-container-low/50 p-sm"
    >
      <div className="mb-sm flex items-center justify-between px-xs">
        <div className="flex items-center gap-xs">
          <h3 className="font-label-md text-label-md uppercase tracking-wider text-on-surface">
            {label}
          </h3>
          <span className="rounded bg-surface-container-high px-1.5 py-0.5 text-[10px] font-bold text-on-surface-variant">
            {tasks.length}
          </span>
        </div>
        {/* Menu kolom ada di acuan. Di v1 belum ada tindakan tingkat kolom —
            kolom tidak bisa ditambah, diubah nama, maupun disusun ulang — jadi
            tombolnya dinonaktifkan alih-alih dihapus, supaya rangkanya tetap
            sama saat nanti ada isinya. */}
        <button
          type="button"
          disabled
          title="Belum ada tindakan untuk kolom di versi ini"
          className="text-on-surface-variant disabled:opacity-40"
        >
          <span className="material-symbols-outlined text-[20px]">more_horiz</span>
        </button>
      </div>

      <div className="no-scrollbar flex flex-1 flex-col gap-sm overflow-y-auto pb-lg">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            showFolder={showFolder}
            onOpen={onOpenTask}
            onArchive={onArchive}
            draggable={Boolean(onDropTask)}
          />
        ))}

        {/* Kolom kosong tetap tampil dengan judulnya — ia juga area jatuh untuk
            seret-lepas, jadi menyembunyikannya akan memutus alurnya. */}
        {tasks.length === 0 && (
          <p className="px-xs py-md font-label-md text-label-md text-on-surface-variant">
            Belum ada tugas
          </p>
        )}

        {onAddTask && (
          <button
            type="button"
            onClick={onAddTask}
            className="flex items-center justify-center gap-xs rounded-lg py-xs font-label-md text-label-md text-on-surface-variant transition-all hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            Tambah Tugas
          </button>
        )}
      </div>
    </section>
  );
}
