# Acuan desain

Berkas di direktori ini adalah **sumber kebenaran visual** untuk `packages/web`.
Bukan lampiran, bukan arsip — ia dirujuk oleh `design.md` dan diperiksa oleh
uji otomatis.

| Berkas | Isi |
|---|---|
| `kanban-dashboard.html` | Ekspor kode dari Stitch, lengkap dengan konfigurasi token |
| `kanban-dashboard.png` | Tangkapan layar 2560×2048 dari layar yang sama |

**Sumber:** Stitch — proyek *Corporate Task Management Suite*
(`3576116041806007438`), layar *Kanban Dashboard - TaskFlow Enterprise*
(`d5b96465ee2042d19a7e01cac1153aa5`).

## Kenapa disimpan di repo

Versi pertama antarmuka melenceng dari acuan ini: dari 47 warna hanya 15 yang
disalin, dan satu di antaranya (`outline-variant`) ditulis dengan nilai yang
salah. Penyebabnya berkas acuan waktu itu hanya ada di folder sementara, jadi
saat kode ditulis tidak ada sumber yang bisa diperiksa ulang — yang tersisa
cuma catatan di `design.md`, dan catatan itu sudah terlanjur keliru.

Selama berkas ini ada di repo, nilai token tidak perlu diingat oleh siapa pun.

## Aturan

1. Nilai desain **disalin dari berkas ini**, tidak pernah ditulis dari ingatan
   dan tidak pernah "didekatkan" karena terlihat mirip.
2. `packages/web/tests/design-fidelity.test.ts` membandingkan token di
   `tailwind.config.js` dengan token di `kanban-dashboard.html`. Selisih nilai
   menggagalkan uji.
3. Berkas ini **tidak boleh diubah** untuk menyesuaikan kode. Kalau acuannya
   memang berubah, ambil ekspor baru dari Stitch dan catat perubahannya di
   `design.md`.
4. Yang **tidak** diadopsi dari acuan adalah fiturnya — prioritas, penghitung
   waktu kerja, filter, pencarian global, notifikasi, analytics, dan kolom
   keempat. Semuanya Non-Goal. Daftar lengkapnya di `design.md` bagian
   *Yang diadopsi dan yang dibuang dari acuan*.
