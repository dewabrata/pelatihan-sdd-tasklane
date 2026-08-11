# Technical Design: tasklane v1

## Pilihan arsitektur

**Yang dipilih:** monorepo TypeScript dengan tiga package — `shared`, `api`,
`web`. Penyimpanan data di memori proses API.

**Yang ditolak dan alasannya:**

| Pilihan | Alasan ditolak |
|---|---|
| Database sungguhan (Postgres) | Untuk v1 belum diperlukan. Menambah setup tanpa menambah pelajaran. Migrasi ke database nanti tidak mengubah kontrak API. |
| Frontend dan backend digabung satu package | Kontrak tipe jadi tidak punya tempat netral. Justru pemisahan inilah yang kita butuhkan. |
| Tipe didefinisikan di masing-masing package | Compiler tidak bisa mendeteksi ketidaksesuaian. Rusaknya baru ketahuan di produksi. |

## Model data

```ts
type TaskStatus = "todo" | "doing" | "done";
type FolderType = "personal" | "shared";

interface Folder {
  id: string;
  name: string;
  type: FolderType;
  ownerId: string;
}

interface Task {
  id: string;
  folderId: string;
  title: string;
  description: string | null;
  assigneeId: string | null;
  deadline: string | null;   // ISO 8601, tanggal saja
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}
```

### Tiga keputusan beserta alasannya

1. **`status` memakai union type, bukan string bebas.**
   Salah ketik seperti `"Done"` langsung ditolak compiler, bukan diam-diam
   masuk ke data.

2. **`assigneeId` boleh `null`.**
   Datang langsung dari spesifikasi US-3: sistem harus memperbolehkan task
   tanpa assignee.

3. **`deadline` disimpan sebagai string ISO, bukan objek `Date`.**
   Data yang lewat jaringan selalu berubah jadi string. Mengonversinya
   bolak-balik adalah sumber bug zona waktu yang paling sering terjadi.

## Kontrak API

```
GET    /api/folders               -> Folder[]
GET    /api/folders/:id/tasks     -> Task[]
POST   /api/tasks                 -> Task        (201)
PATCH  /api/tasks/:id             -> Task
DELETE /api/tasks/:id             -> 204
```

Bentuk error seragam untuk semua endpoint:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "judul task wajib diisi" } }
```

| Kode | Kapan dipakai | HTTP |
|---|---|---|
| `VALIDATION_ERROR` | Input tidak sah | 400 |
| `NOT_FOUND` | Task atau folder tidak ada | 404 |
| `FORBIDDEN` | Mengakses folder pribadi milik orang lain | 403 |

## Penanganan error dan kasus tepi

- Judul kosong atau hanya spasi ditolak dengan `VALIDATION_ERROR`
- Deadline lebih awal dari hari ini ditolak dengan `VALIDATION_ERROR`
- Status di luar tiga nilai yang tersedia ditolak dengan `VALIDATION_ERROR`
- Assignee yang bukan anggota tim ditolak dengan `VALIDATION_ERROR`
- Folder pribadi milik pengguna lain menghasilkan `FORBIDDEN`
- Kolom yang kosong tetap ditampilkan, tidak disembunyikan

## Yang sengaja tidak ditangani di v1

Sesuai non-goals di proposal: notifikasi, komentar, lampiran, sub-task,
laporan, integrasi luar, riwayat perubahan, dan multi-workspace.
