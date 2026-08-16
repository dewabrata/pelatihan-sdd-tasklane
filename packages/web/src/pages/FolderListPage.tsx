import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiRoutes, type Folder } from '@tasklane/shared';
import { api } from '../api/client';
import { readUser } from '../auth/session';
import { useAsync } from '../hooks/useAsync';
import { AppShell, PageHeader, PrimaryButton, SecondaryButton } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InlineLoading } from '../components/LoadingState';
import { PromptDialog } from '../components/PromptDialog';

/**
 * Daftar folder, dipisah antara folder tim dan folder pribadi.
 *
 * Perhatikan yang tidak ada di sini: tindakan menghapus folder. Folder tidak
 * dapat dihapus, jadi tombolnya memang tidak pernah dibuat — bukan disembunyikan.
 */
export function FolderListPage() {
  const navigate = useNavigate();
  const user = readUser();
  const { data, galat, memuat, muatUlang } = useAsync<Folder[]>(() =>
    api.get<Folder[]>(ApiRoutes.folders()),
  );

  const [buat, setBuat] = useState<'pribadi' | 'tim' | null>(null);

  async function buatFolder(kind: 'pribadi' | 'tim', name: string) {
    setBuat(null);
    await api.post<Folder>(ApiRoutes.folders(), { name, kind });
    muatUlang();
  }

  const tim = data?.filter((f) => f.kind === 'tim') ?? [];
  const pribadi = data?.filter((f) => f.kind === 'pribadi') ?? [];

  return (
    <AppShell>
      <PageHeader
        title="Folder"
        subtitle="Tempat tugas hidup. Folder tidak dapat dihapus."
        actions={
          <>
            <SecondaryButton icon="add" onClick={() => setBuat('pribadi')}>
              Folder Pribadi
            </SecondaryButton>
            {user?.role === 'admin' && (
              <PrimaryButton icon="add" onClick={() => setBuat('tim')}>
                Folder Tim
              </PrimaryButton>
            )}
          </>
        }
      />

      <div className="no-scrollbar flex-1 overflow-y-auto p-lg">
        {memuat && <InlineLoading label="Memuat folder…" />}
        {galat && <ErrorState message={galat} onRetry={muatUlang} />}

        {data && (
          <div className="flex flex-col gap-lg">
          <Bagian judul="Folder Tim" folders={tim} kosong="Belum ada folder tim." onBuka={navigate} />
          <Bagian
            judul="Folder Pribadi"
            folders={pribadi}
            kosong="Belum ada folder pribadi."
            onBuka={navigate}
            />
          </div>
        )}
      </div>

      {buat && (
        <PromptDialog
          title={buat === 'tim' ? 'Folder tim baru' : 'Folder pribadi baru'}
          label="Nama folder"
          placeholder={buat === 'tim' ? 'mis. Proyek Alpha' : 'mis. Catatan Saya'}
          submitLabel="Buat folder"
          onCancel={() => setBuat(null)}
          onSubmit={(name) => void buatFolder(buat, name)}
        />
      )}
    </AppShell>
  );
}

function Bagian({
  judul,
  folders,
  kosong,
  onBuka,
}: {
  judul: string;
  folders: Folder[];
  kosong: string;
  onBuka: (to: string) => void;
}) {
  return (
    <section>
      <h2 className="mb-sm text-label-md uppercase text-on-surface-variant">{judul}</h2>
      {folders.length === 0 ? (
        <EmptyState title={kosong} />
      ) : (
        <ul className="grid grid-cols-3 gap-md">
          {folders.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                onClick={() => onBuka(`/folder/${folder.id}`)}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest p-md text-left shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="material-symbols-outlined mb-xs block text-[20px] text-on-surface-variant">
                  {folder.kind === 'tim' ? 'group' : 'lock'}
                </span>
                <span className="block text-data-tabular text-primary">{folder.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
