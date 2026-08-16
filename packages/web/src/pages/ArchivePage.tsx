import { useParams } from 'react-router-dom';
import { ApiRoutes, type TaskCard as TaskCardData } from '@tasklane/shared';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { AppShell, PageHeader } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InlineLoading } from '../components/LoadingState';
import { formatLengkap } from '../format/datetime';

export function ArchivePage() {
  const { folderId = '' } = useParams();
  const { data, galat, memuat, muatUlang } = useAsync<TaskCardData[]>(
    () => api.get<TaskCardData[]>(ApiRoutes.archive(folderId)),
    [folderId],
  );

  async function kembalikan(taskId: string) {
    await api.post(ApiRoutes.taskUnarchive(taskId));
    muatUlang();
  }

  return (
    <AppShell>
      <PageHeader
        title="Arsip"
        subtitle="Tugas selesai yang sudah diarsipkan. Datanya tetap utuh, termasuk lampirannya."
      />

      <div className="no-scrollbar flex-1 overflow-y-auto p-lg">
      {memuat && <InlineLoading label="Memuat arsip…" />}
      {galat && <ErrorState message={galat} onRetry={muatUlang} />}

      {data && data.length === 0 && (
        <EmptyState
          title="Arsip masih kosong."
          hint="Tugas masuk ke sini setelah Anda menekan Arsipkan pada kartu yang sudah selesai."
        />
      )}

      {data && data.length > 0 && (
        <ul className="flex flex-col gap-xs">
          {data.map((task) => (
            <li
              key={task.id}
              className="flex items-center justify-between rounded-lg border border-outline-variant bg-surface-container-lowest p-sm"
            >
              <div>
                <p className="text-data-tabular text-primary">{task.title}</p>
                <p className="text-label-md text-on-surface-variant">
                  Diarsipkan {formatLengkap(task.archivedAt)}
                  {task.pic ? ` · ${task.pic.name}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void kembalikan(task.id)}
                className="flex items-center gap-1 rounded border border-outline-variant px-2 py-1 text-label-md text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[16px]">unarchive</span>
                Kembalikan ke papan
              </button>
            </li>
          ))}
        </ul>
      )}
      </div>
    </AppShell>
  );
}
