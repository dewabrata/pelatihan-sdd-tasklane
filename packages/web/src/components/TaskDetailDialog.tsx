import { useState } from 'react';
import {
  ApiRoutes,
  ATTACHMENT_FORM_FIELD,
  type Attachment,
  type TaskDetail,
  type UserSummary,
} from '@tasklane/shared';
import { api, ApiCallError } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { formatLengkap, fromInputValue, toInputValue } from '../format/datetime';
import { ErrorState } from './ErrorState';
import { InlineLoading } from './LoadingState';
import { ConfirmDialog } from './ConfirmDialog';
import { AttachmentPanel } from './AttachmentPanel';

interface Props {
  taskId: string;
  folderId: string;
  onClose: () => void;
  onChanged: () => void;
}

/**
 * Rincian tugas: tempat deskripsi, PIC, tanggal mulai, dan tenggat diubah.
 *
 * Tanggal mulai sengaja hanya ada di sini, tidak di kartu — ia data yang dibaca
 * saat merencanakan, bukan saat memindai papan.
 */
export function TaskDetailDialog({ taskId, folderId, onClose, onChanged }: Props) {
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const { data, galat, memuat, muatUlang } = useAsync<TaskDetail>(
    () => api.get<TaskDetail>(ApiRoutes.task(taskId)),
    [taskId],
  );
  const anggota = useAsync<UserSummary[]>(
    () => api.get<UserSummary[]>(ApiRoutes.folderMembers(folderId)),
    [folderId],
  );

  async function simpan(patch: Record<string, unknown>) {
    setGalatSimpan(null);
    try {
      await api.patch(ApiRoutes.task(taskId), patch);
      muatUlang();
      onChanged();
    } catch (err) {
      setGalatSimpan(err instanceof ApiCallError ? err.message : 'Gagal menyimpan.');
    }
  }

  const [konfirmasiHapus, setKonfirmasiHapus] = useState(false);

  async function hapus() {
    setKonfirmasiHapus(false);
    await api.del(ApiRoutes.task(taskId));
    onChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/30 p-lg">
      <div className="max-h-full w-[560px] overflow-y-auto rounded-xl bg-surface-container-lowest p-lg">
        {memuat && <InlineLoading label="Memuat tugas…" />}
        {galat && <ErrorState message={galat} onRetry={muatUlang} />}

        {data && (
          <>
            <div className="mb-md flex items-start justify-between gap-md">
              <input
                defaultValue={data.title}
                onBlur={(e) => e.target.value !== data.title && simpan({ title: e.target.value })}
                className="w-full rounded border-transparent px-0 text-headline-md text-primary hover:border-outline-variant"
              />
              <button type="button" onClick={onClose} className="material-symbols-outlined text-[20px]">
                close
              </button>
            </div>

            {galatSimpan && <div className="mb-md"><ErrorState message={galatSimpan} /></div>}

            <label className="mb-md block">
              <span className="mb-1 block text-label-md uppercase text-on-surface-variant">
                Deskripsi
              </span>
              <textarea
                defaultValue={data.description ?? ''}
                onBlur={(e) => simpan({ description: e.target.value || null })}
                rows={3}
                className="w-full rounded border-outline-variant text-body-md"
              />
            </label>

            <label className="mb-md block">
              <span className="mb-1 block text-label-md uppercase text-on-surface-variant">
                PIC
              </span>
              <select
                defaultValue={data.picId ?? ''}
                onChange={(e) => simpan({ picId: e.target.value || null })}
                className="w-full rounded border-outline-variant text-body-md"
              >
                <option value="">Belum ditugaskan</option>
                {(anggota.data ?? [])
                  .filter((u) => u.deactivatedAt === null || u.id === data.picId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {u.deactivatedAt ? ' (nonaktif)' : ''}
                    </option>
                  ))}
              </select>
            </label>

            <div className="mb-md grid grid-cols-2 gap-md">
              <label className="block">
                <span className="mb-1 block text-label-md uppercase text-on-surface-variant">
                  Mulai
                </span>
                <input
                  type="datetime-local"
                  defaultValue={toInputValue(data.startAt)}
                  onBlur={(e) => simpan({ startAt: fromInputValue(e.target.value) })}
                  className="w-full rounded border-outline-variant text-body-md"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-label-md uppercase text-on-surface-variant">
                  Tenggat
                </span>
                <input
                  type="datetime-local"
                  defaultValue={toInputValue(data.dueAt)}
                  onBlur={(e) => simpan({ dueAt: fromInputValue(e.target.value) })}
                  className="w-full rounded border-outline-variant text-body-md"
                />
              </label>
            </div>

            {data.isOverdue && (
              <p className="mb-md flex items-center gap-1 rounded bg-error-container p-xs text-body-md text-error">
                <span className="material-symbols-outlined text-[16px]">event_busy</span>
                Tenggat sudah lewat pada {formatLengkap(data.dueAt)}
              </p>
            )}

            <AttachmentPanel
              judul="Lampiran tugas"
              daftar={data.attachments}
              onUnggah={async (file) => {
                const form = new FormData();
                form.append(ATTACHMENT_FORM_FIELD, file);
                await api.upload<Attachment>(ApiRoutes.taskAttachments(taskId), form);
                muatUlang();
              }}
              onHapus={async (id) => {
                await api.del(ApiRoutes.attachment(id));
                muatUlang();
              }}
            />

            <button
              type="button"
              onClick={() => setKonfirmasiHapus(true)}
              className="mt-lg font-label-md text-label-md text-error hover:underline"
            >
              Hapus tugas
            </button>

            {konfirmasiHapus && (
              <ConfirmDialog
                title="Hapus tugas ini?"
                message={
                  data.attachments.length > 0
                    ? `Tugas ini beserta ${data.attachments.length} lampirannya akan dihapus permanen. Tidak ada tempat sampah, jadi tidak dapat dibatalkan. Kalau maksud Anda merapikan papan, pakai Arsipkan.`
                    : 'Tugas ini akan dihapus permanen. Tidak ada tempat sampah, jadi tidak dapat dibatalkan. Kalau maksud Anda merapikan papan, pakai Arsipkan.'
                }
                onConfirm={hapus}
                onCancel={() => setKonfirmasiHapus(false)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
