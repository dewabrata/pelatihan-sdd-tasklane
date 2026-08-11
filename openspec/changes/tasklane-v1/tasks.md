# Tasks: tasklane v1

Urutannya penting. Tipe bersama dikerjakan paling awal supaya semua task
berikutnya punya pijakan yang sama.

- [x] 1. Definisikan tipe domain di `packages/shared/src/index.ts`
       (TaskStatus, FolderType, Folder, Task, bentuk error)
- [x] 2. Buat penyimpanan data di memori pada `packages/api/src/store.ts`
       beserta data awal satu folder pribadi dan satu folder bersama
- [x] 3. Buat fungsi validasi di `packages/api/src/validation.ts`
- [x] 4. Buat endpoint `GET /api/folders` dan `GET /api/folders/:id/tasks`
- [x] 5. Buat endpoint `POST /api/tasks` beserta validasinya
- [x] 6. Buat endpoint `PATCH /api/tasks/:id` beserta validasinya
- [x] 7. Buat endpoint `DELETE /api/tasks/:id`
- [x] 8. Buat lapisan pemanggil API di `packages/web/src/api.ts`
- [x] 9. Buat komponen papan tiga kolom di `packages/web/src/Board.tsx`
- [x] 10. Buat komponen kartu task di `packages/web/src/TaskCard.tsx`
- [x] 11. Buat form penambahan task
- [x] 12. Sambungkan aksi ubah status dan hapus task
