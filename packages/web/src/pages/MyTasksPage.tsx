import { useState } from 'react';
import { ApiRoutes, type BoardView, type Task, type TaskStatus } from '@tasklane/shared';
import { api, ApiCallError } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { AppShell, PageHeader } from '../components/AppShell';
import { Board } from '../components/Board';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';

export function MyTasksPage() {
  const [galatAksi, setGalatAksi] = useState<string | null>(null);
  const { data, galat, memuat, muatUlang } = useAsync<BoardView>(() =>
    api.get<BoardView>(ApiRoutes.myTasks()),
  );

  const semua = data
    ? [...data.belumDikerjakan, ...data.sedangDikerjakan, ...data.selesai]
    : [];
  const perluDelegasi = semua.filter((t) => t.needsDelegation).length;

  async function pindahkan(taskId: string, status: TaskStatus) {
    setGalatAksi(null);
    try {
      await api.patch<Task>(ApiRoutes.taskStatus(taskId), { status });
      muatUlang();
    } catch (err) {
      setGalatAksi(err instanceof ApiCallError ? err.message : 'Perpindahan gagal disimpan.');
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Tugas Saya"
        subtitle="Semua tugas yang Anda pegang, dari seluruh folder yang dapat Anda akses."
      />

      {/* Tidak ada notifikasi apa pun di v1, jadi ini satu-satunya cara admin
          tahu ada tugas warisan yang menunggu didelegasikan. */}
      {perluDelegasi > 0 && (
        <div className="mx-lg mt-md flex items-center gap-xs rounded-lg bg-error-container p-sm text-error">
          <span className="material-symbols-outlined text-[20px]">assignment_late</span>
          <span className="text-body-md">
            {perluDelegasi} tugas berpindah ke Anda dan menunggu didelegasikan.
          </span>
        </div>
      )}

      {galatAksi && <div className="px-lg pt-md"><ErrorState message={galatAksi} /></div>}
      {memuat && <LoadingState label="Memuat tugas…" />}
      {galat && <div className="p-lg"><ErrorState message={galat} onRetry={muatUlang} /></div>}

      {data && (
        <Board
          board={data}
          showFolder
          emptyTitle="Belum ada tugas yang ditugaskan kepada Anda."
          emptyHint="Tugas akan muncul di sini begitu Anda ditetapkan sebagai PIC."
          onOpenTask={() => undefined}
          onMove={pindahkan}
        />
      )}
    </AppShell>
  );
}
