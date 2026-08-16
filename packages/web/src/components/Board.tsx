import {
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type BoardView,
  type TaskCard as TaskCardData,
  type TaskStatus,
} from '@tasklane/shared';
import { BoardColumn } from './BoardColumn';
import { EmptyState } from './EmptyState';

interface Props {
  board: BoardView;
  showFolder?: boolean;
  emptyTitle: string;
  emptyHint?: string;
  onOpenTask: (taskId: string) => void;
  onMove?: (taskId: string, status: TaskStatus) => void;
  onArchive?: (taskId: string) => void;
  onAddTask?: () => void;
}

function kolomDari(board: BoardView): Record<TaskStatus, TaskCardData[]> {
  return {
    belum_dikerjakan: board.belumDikerjakan,
    sedang_dikerjakan: board.sedangDikerjakan,
    selesai: board.selesai,
  };
}

/**
 * Papan tiga kolom.
 *
 * Wadahnya memakai kelas dari acuan: `flex-1 overflow-x-auto overflow-y-hidden
 * p-lg no-scrollbar flex items-start gap-lg`. Papan yang bergulir mendatar,
 * bukan halamannya.
 *
 * Daftar status berasal dari packages/shared, bukan dari data — urutannya tetap
 * dan tidak dapat diubah pengguna.
 */
export function Board({
  board,
  showFolder,
  emptyTitle,
  emptyHint,
  onOpenTask,
  onMove,
  onArchive,
  onAddTask,
}: Props) {
  const kolom = kolomDari(board);
  const kosong = TASK_STATUS_ORDER.every((s) => kolom[s].length === 0);

  if (kosong) {
    return (
      <div className="flex flex-1 items-center justify-center p-lg">
        <EmptyState title={emptyTitle} hint={emptyHint} onAction={onAddTask} actionLabel="Buat tugas pertama" />
      </div>
    );
  }

  return (
    <div className="no-scrollbar flex flex-1 items-start gap-lg overflow-x-auto overflow-y-hidden p-lg">
      {TASK_STATUS_ORDER.map((status) => (
        <BoardColumn
          key={status}
          status={status}
          label={TASK_STATUS_LABELS[status]}
          tasks={kolom[status]}
          showFolder={showFolder}
          onOpenTask={onOpenTask}
          onDropTask={onMove}
          onArchive={onArchive}
          onAddTask={status === 'belum_dikerjakan' ? onAddTask : undefined}
        />
      ))}
    </div>
  );
}
