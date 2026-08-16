import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiRoutes, type BoardView, type Task, type TaskStatus } from '@tasklane/shared';
import { api, ApiCallError } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { AppShell, PageHeader, PrimaryButton, SecondaryButton } from '../components/AppShell';
import { Board } from '../components/Board';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { PromptDialog } from '../components/PromptDialog';
import { TaskDetailDialog } from '../components/TaskDetailDialog';

export function BoardPage() {
  const { folderId = '' } = useParams();
  const navigate = useNavigate();
  const [taskTerbuka, setTaskTerbuka] = useState<string | null>(null);
  const [buatTugas, setBuatTugas] = useState(false);
  const [galatAksi, setGalatAksi] = useState<string | null>(null);

  const { data, setData, galat, memuat, muatUlang } = useAsync<BoardView>(
    () => api.get<BoardView>(ApiRoutes.board(folderId)),
    [folderId],
  );

  /**
   * Perpindahan diterapkan optimistis lebih dulu, lalu dikembalikan ke kolom
   * asal kalau penyimpanan gagal.
   *
   * Kartu yang diam-diam melompat balik tanpa penjelasan lebih membingungkan
   * daripada galat, jadi kegagalannya selalu ikut diberitahukan.
   */
  async function pindahkan(taskId: string, status: TaskStatus) {
    if (!data) return;
    const sebelum = data;
    setGalatAksi(null);

    const semua = [...data.belumDikerjakan, ...data.sedangDikerjakan, ...data.selesai];
    const kartu = semua.find((t) => t.id === taskId);
    if (!kartu || kartu.status === status) return;

    const setelah = [...semua.filter((t) => t.id !== taskId), { ...kartu, status }];
    setData({
      folder: data.folder,
      belumDikerjakan: setelah.filter((t) => t.status === 'belum_dikerjakan'),
      sedangDikerjakan: setelah.filter((t) => t.status === 'sedang_dikerjakan'),
      selesai: setelah.filter((t) => t.status === 'selesai'),
    });

    try {
      await api.patch<Task>(ApiRoutes.taskStatus(taskId), { status });
    } catch (err) {
      setData(sebelum);
      setGalatAksi(err instanceof ApiCallError ? err.message : 'Perpindahan gagal disimpan.');
    }
  }

  async function arsipkan(taskId: string) {
    try {
      await api.post(ApiRoutes.taskArchive(taskId));
      muatUlang();
    } catch (err) {
      setGalatAksi(err instanceof ApiCallError ? err.message : 'Gagal mengarsipkan.');
    }
  }

  return (
    <AppShell>
      <PageHeader
        title={data?.folder?.name ?? 'Papan'}
        subtitle="Papan tidak menyegarkan sendiri — muat ulang untuk melihat perubahan rekan."
        actions={
          <>
            <SecondaryButton icon="archive" onClick={() => navigate(`/folder/${folderId}/arsip`)}>
              Arsip
            </SecondaryButton>
            <PrimaryButton icon="add" onClick={() => setBuatTugas(true)}>
              Tugas Baru
            </PrimaryButton>
          </>
        }
      />

      {galatAksi && (
        <div className="px-lg pt-md">
          <ErrorState message={galatAksi} />
        </div>
      )}

      {memuat && <LoadingState label="Memuat papan…" />}
      {galat && (
        <div className="p-lg">
          <ErrorState message={galat} onRetry={muatUlang} />
        </div>
      )}

      {data && (
        <Board
          board={data}
          emptyTitle="Folder ini belum berisi tugas."
          emptyHint="Buat tugas pertama untuk mulai."
          onOpenTask={setTaskTerbuka}
          onMove={pindahkan}
          onArchive={arsipkan}
          onAddTask={() => setBuatTugas(true)}
        />
      )}

      {buatTugas && (
        <PromptDialog
          title="Tugas baru"
          label="Judul tugas"
          placeholder="mis. Susun laporan Q3"
          submitLabel="Buat tugas"
          onCancel={() => setBuatTugas(false)}
          onSubmit={async (title) => {
            setBuatTugas(false);
            await api.post<Task>(ApiRoutes.folderTasks(folderId), { title });
            muatUlang();
          }}
        />
      )}

      {taskTerbuka && (
        <TaskDetailDialog
          taskId={taskTerbuka}
          folderId={folderId}
          onClose={() => setTaskTerbuka(null)}
          onChanged={muatUlang}
        />
      )}
    </AppShell>
  );
}
