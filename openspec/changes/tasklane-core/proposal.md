# TaskLane — Inti Aplikasi Pengelolaan Pekerjaan Tim

> **Cara membaca dokumen ini.**
> Tanda **[ASUMSI]** menandai hal yang **tidak pernah disebut klien**. Saya isi
> sendiri supaya pekerjaan bisa jalan, tapi setiap tanda itu adalah keputusan
> yang belum diketuk klien. Kalau salah, yang berubah bukan cuma kode — bisa
> sampai ke model data. Baca bagian *Pertanyaan Terbuka* sebelum menyetujui.

## Why

Klien punya tim yang pekerjaannya sekarang tersebar — tidak ada satu tempat
untuk melihat siapa mengerjakan apa dan kapan jatuh temponya. Yang diminta:
tiap orang punya daftar tugas sendiri, ada folder yang dibagi ke tim, tugas
bisa ditugaskan ke orang, punya deadline, statusnya kelihatan, dan tampilannya
berupa papan.

Permintaan itu pendek, dan justru karena pendek ia bisa ditafsirkan beberapa
cara. Empat titik terbesar sudah dikonfirmasi ke klien (folder = wadah tugas
**sekaligus** bisa dilampiri berkas; daftar pribadi = folder privat **sekaligus**
tampilan "tugas saya"; ada peran admin/anggota; kolom papan tetap tiga).
Belakangan klien menjawab hampir seluruh pertanyaan terbuka — sembilan belas dari
dua puluh. Jawaban itu tidak sekadar mengisi kekosongan, beberapa di antaranya
membatalkan rencana yang sudah ditulis: basis data pindah dari SQLite ke
PostgreSQL, penghapusan folder dicabut sama sekali, tenggat naik dari tanggal
menjadi tanggal-dan-jam, dan muncul dua hal yang sebelumnya tidak ada — tanggal
mulai serta arsip untuk tugas selesai. Semuanya tercatat di bagian
*Jawaban Klien* di bawah.

Yang perlu disadari: menjawab pertanyaan tidak menghabiskan pertanyaan. Beberapa
jawaban justru memunculkan turunan baru — "pindah ke admin" tidak menyebut admin
yang mana, "folder tidak boleh dihapus" tidak menyebut apa yang terjadi pada
folder yang sudah tidak terpakai. Turunan itu ada di bagian
*Pertanyaan Terbuka yang Tersisa*.

## What Changes

**Akun & peran**
- Login dengan email + kata sandi. Dua peran: **admin** dan **anggota**.
  Admin mengelola anggota dan folder tim; anggota mengisi dan menggerakkan tugas.
- **[DIJAWAB KLIEN]** Satu organisasi saja — bukan multi-perusahaan/multi-tenant.
  Jumlah penggunanya bisa banyak, tapi semuanya di bawah satu organisasi.
- **[DIJAWAB KLIEN]** Akun dibuat oleh admin (undang lewat email), bukan
  pendaftaran mandiri.
- **[DIJAWAB KLIEN]** Saat seseorang keluar dari tim, tugasnya **tidak** dihapus
  dan **tidak** dibiarkan tanpa penanggung jawab. Tugas berpindah sementara ke
  **admin**, lalu admin yang mendelegasikannya ke orang lain. Perpindahan ini
  otomatis; pendelegasian ulangnya manual.
- [ASUMSI] Sesi login pakai token yang kedaluwarsa; tanpa "ingat saya" dan
  tanpa lupa-kata-sandi di rilis pertama.

**Folder**
- Dua jenis folder: **folder tim** (dibagi ke anggota tertentu) dan
  **folder pribadi** (hanya pemiliknya yang lihat).
- Setiap tugas hidup di dalam tepat satu folder, **dan tetap di sana** — tugas
  tidak bisa dipindahkan antar folder. **[DIJAWAB KLIEN]**
- **[DIJAWAB KLIEN]** Folder rata — tidak ada folder di dalam folder.
- **[DIJAWAB KLIEN]** Folder **tidak bisa dihapus**. Tidak ada tombol hapus
  folder sama sekali, jadi tidak ada juga penghapusan berantai yang ikut
  membawa tugas dan lampiran.
- **[DIJAWAB KLIEN]** Folder punya lampirannya sendiri, terpisah dari lampiran
  yang menempel pada tugas.
- [ASUMSI] Keanggotaan folder tim ditentukan admin; belum ada permintaan
  bergabung mandiri.

**Tugas**
- Buat, ubah, hapus tugas. Isi tugas: judul, deskripsi, PIC, tanggal mulai,
  tenggat, status.
- **[DIJAWAB KLIEN]** Satu tugas = satu orang. Orang itu berperan sebagai
  **PIC** (penanggung jawab) dan boleh diganti ke orang lain kapan saja, tapi
  tetap satu orang pada satu waktu.
- **[DIJAWAB KLIEN]** Tugas punya **tanggal mulai** dan **tenggat**, keduanya
  **sampai ke jam**, bukan tanggal saja.
- [ASUMSI] Tugas boleh tanpa PIC, tanpa tanggal mulai, dan tanpa tenggat —
  ketiganya opsional.
- [ASUMSI] Zona waktu tunggal **WIB (Asia/Jakarta)** untuk semua pengguna;
  waktu disimpan dalam UTC dan ditampilkan sebagai WIB. Belum ada penanganan
  pengguna lintas zona waktu.
- [ASUMSI] PIC harus anggota folder tersebut.

**Status & papan**
- Tiga status tetap: **Belum Dikerjakan → Sedang Dikerjakan → Selesai**.
  Tidak bisa ditambah atau diganti nama **oleh pengguna**.
- **[DIJAWAB KLIEN]** Kolom boleh bertambah nanti, tapi lewat rilis baru yang
  dikerjakan developer — bukan pengaturan yang bisa diubah admin sendiri.
  Konsekuensinya ditulis terus terang: penambahan kolom di kemudian hari bukan
  pekerjaan sepele, perkiraannya 1–2 hari kerja plus migrasi data. Kalau ternyata
  kolom akan sering berubah, keputusan ini yang pertama harus ditinjau ulang.
- **[DIJAWAB KLIEN]** Tugas yang sudah **Selesai** dipindahkan ke **arsip**
  (bucket terpisah) lewat tombol **Arsipkan** — manual, bukan otomatis dan bukan
  seketika saat ditandai Selesai. Kartu yang diarsipkan hilang dari papan tapi
  tidak terhapus; arsip bisa dibuka dan tugasnya bisa dikembalikan ke papan.
- Papan Kanban: satu kolom per status, tugas dipindah dengan seret-lepas.
- Tampilan **"Tugas Saya"**: papan yang menyaring semua tugas yang ditugaskan
  ke pengguna yang sedang login, dari seluruh folder yang bisa ia akses.
- [ASUMSI] Perpindahan status bebas ke segala arah (boleh mundur), tanpa
  aturan alur kerja.
- [ASUMSI] Tugas lewat deadline diberi penanda visual, tapi statusnya tidak
  berubah otomatis.

**Lampiran berkas**
- Berkas bisa dilampirkan ke **tugas maupun ke folder**; anggota folder bisa
  mengunduhnya. **[DIJAWAB KLIEN]**
- **[DIJAWAB KLIEN]** Disimpan di disk server sendiri (*on-premise*), bukan
  layanan awan.
- **[DIJAWAB KLIEN]** Tidak ada berkas yang butuh pembatasan lebih ketat dari
  "anggota folder" — akses lampiran mengikuti akses foldernya, tanpa aturan
  rahasia tersendiri.
- **[DIJAWAB KLIEN]** Perkiraan volume: **50–100 MB per orang**. Batas 10 MB per
  berkas tetap berlaku.
- [ASUMSI] Angka 50–100 MB dipakai untuk merencanakan kapasitas disk, **bukan**
  ditegakkan sistem sebagai kuota. Tidak ada kode yang menolak unggahan karena
  seseorang sudah melewati jatahnya. Kalau klien ingin itu ditegakkan, ini
  tambahan pekerjaan tersendiri.
- [ASUMSI] Tanpa pratinjau di browser, tanpa versi berkas, tanpa pencarian isi.

## Non-Goals

Bagian ini penting justru karena hal-hal berikut **wajar dikira klien sudah
termasuk**. Tidak ada satu pun yang disebut di permintaan, dan tidak ada satu
pun yang akan dibangun di rilis ini.

*Yang paling mungkin dikira sudah termasuk:*
- **Notifikasi apa pun** — tidak ada email, push, atau lonceng dalam aplikasi.
  Tugas baru yang ditugaskan ke seseorang tidak memberi tahu orang itu.
  Deadline yang lewat juga tidak mengirim peringatan.
- **Komentar dan diskusi di tugas** — tidak ada. Ini fitur yang hampir selalu
  diasumsikan ada di aplikasi "papan tugas".
- **Riwayat aktivitas / jejak audit** — tidak ada catatan siapa memindahkan
  tugas apa dan kapan.
- **Kolaborasi waktu-nyata** — papan tidak menyegarkan sendiri. Kalau rekan
  memindahkan kartu, Anda baru melihatnya setelah memuat ulang halaman.
- **Aplikasi seluler dan tampilan responsif** — dirancang untuk layar desktop.
- **Laporan, grafik, ringkasan beban kerja** — tidak ada dasbor statistik.

*Yang jelas di luar hubungan, ditulis agar tidak muncul di tengah jalan:*
- Pencatatan waktu kerja (timesheet), penggajian, absensi.
- Faktur, penagihan, atau langganan berbayar.
- Obrolan/chat antar anggota.
- Kalender pribadi dan sinkronisasi ke Google Calendar / Outlook.
- Impor dari Trello, Jira, Asana, atau spreadsheet.
- Templat tugas, tugas berulang, sub-tugas, ketergantungan antar tugas.
- Label, prioritas, estimasi, poin.
- Pencarian global lintas folder.
- Integrasi Slack/WhatsApp, webhook, atau API publik untuk pihak ketiga.
- Tamu eksternal / berbagi papan ke luar organisasi lewat tautan.
- Mode gelap, kustomisasi tema, multi-bahasa.
- Ekspor data ke CSV/PDF, cadangan mandiri, kepatuhan GDPR.

## Jawaban Klien

Dua puluh pertanyaan diajukan; sembilan belas terjawab. Nomornya sengaja
dipertahankan supaya tetap bisa dirujuk dari `design.md`, `tasks.md`, dan
percakapan dengan klien.

**Orang & akses**
1. ✅ Penggunanya **banyak** — bukan tim sepuluh orang. Akibatnya basis data
   bukan lagi SQLite melainkan **PostgreSQL** (`design.md` Keputusan 1).
2. ✅ **Satu organisasi** saja. Tanpa entitas organisasi, tanpa kolom tenant.
3. ✅ **Admin yang mengundang.** Tidak ada pendaftaran mandiri.
4. ✅ Orang keluar → tugasnya **pindah ke admin** secara otomatis sebagai
   penampungan sementara, lalu **admin mendelegasikannya** ke orang lain secara
   manual. Tugas tidak ikut terhapus dan tidak dibiarkan tanpa PIC.
5. ✅ Admin **tidak boleh** melihat isi folder pribadi anggota. Ini menutup
   satu-satunya celah yang tersisa di aturan izin — tidak ada jalan pintas peran.

**Folder & tugas**
6. ✅ **Satu tugas satu orang**, berperan sebagai PIC. Boleh diganti, tidak boleh
   jamak.
7. ✅ Tugas **tidak bisa dipindah antar folder**. Yang berpindah adalah orangnya
   (PIC didelegasikan), bukan tugasnya. Salah menaruh folder berarti hapus lalu
   buat ulang.
8. ✅ Folder **tidak perlu bersarang**. Struktur tetap rata.
9. ✅ Folder **tidak boleh dihapus**. Tidak ada tombol hapus folder, jadi tidak
   ada penghapusan berantai yang membawa tugas dan lampirannya.
10. ✅ Tugas **Selesai** dipindahkan ke **arsip** lewat tombol **Arsipkan** —
    manual, atas perintah orang, bukan otomatis dan bukan seketika.

**Deadline & status**
11. ✅ Tenggat **sampai ke jam**, bukan tanggal saja.
12. ✅ Tenggat lewat → **berubah warna** dulu. Status tidak berubah sendiri, dan
    tidak ada tindakan lain yang menyusul di rilis ini.
13. ✅ Tugas perlu **tanggal mulai** dan tanggal selesai, keduanya sampai jam.
14. ✅ Kolom **tetap tiga**. Penambahan kolom nanti dikerjakan developer lewat
    rilis baru, bukan lewat pengaturan yang bisa diubah admin sendiri.

**Berkas**
15. ✅ Perkiraan **50–100 MB per orang**. Disk server sendiri cukup untuk angka
    ini; tidak perlu penyimpanan awan.
16. ✅ **Folder juga punya lampirannya sendiri**, tidak harus menempel ke tugas.
17. ✅ **Tidak ada** berkas rahasia yang butuh pembatasan lebih ketat dari
    "anggota folder".

**Operasional**
18. ✅ **On-premise** — server milik klien; pengembangan di mesin lokal.
19. ⏳ **Belum ditentukan** apakah data wajib berada di Indonesia. Ini satu-satunya
    pertanyaan asli yang belum terjawab. Karena 18 sudah dijawab *on-premise*,
    jawabannya kemungkinan besar terpenuhi dengan sendirinya — tapi kalau nanti
    ada rencana memindahkan ke awan, pertanyaan ini hidup lagi.
20. ✅ **Tim IT klien** yang merawat setelah serah terima. Ini yang membuat
    beban operasional PostgreSQL (`design.md`) bisa diterima — ada yang merawat.

## Pertanyaan Terbuka yang Tersisa

Jawaban di atas menutup banyak hal, tapi memunculkan pertanyaan turunan yang
baru. Semuanya sudah saya isi dengan asumsi agar pekerjaan bisa jalan; yang
bertanda 🔴 sebaiknya dikoreksi sebelum bagian terkait dikerjakan.

**Dari jawaban nomor 4 (orang resign)**
21. 🔴 "Admin" itu bisa lebih dari satu orang, sementara satu tugas hanya boleh
    punya satu PIC — jadi "pindah ke semua admin" tidak bisa dijalankan apa
    adanya. Asumsi sekarang: PIC diisi **admin yang melakukan tindakan**
    (mengeluarkan anggota atau menonaktifkan akun), dan tugasnya diberi tanda
    "perlu didelegasikan" supaya admin lain tetap bisa melihat dan mengambil
    alih. Lihat `design.md` Keputusan 15.
22. Apakah akun orang yang resign dinonaktifkan atau dihapus? Asumsi:
    **dinonaktifkan** — dihapus akan memutus jejak siapa yang dulu mengerjakan apa.

**Dari jawaban nomor 9 (folder tidak boleh dihapus)**
23. 🔴 Kalau sebuah folder sudah tidak dipakai lagi, apa yang terjadi? Sekarang
    ia menumpuk di daftar folder selamanya. Asumsi: **belum ada penanganan** di
    rilis ini. Kalau klien ingin folder bisa diarsipkan atau disembunyikan, itu
    tambahan pekerjaan tersendiri.

**Dari jawaban nomor 10 (arsip)**
24. Siapa yang boleh mengarsipkan dan mengembalikan tugas dari arsip — semua
    anggota folder, atau admin saja? Asumsi: **semua anggota folder**, sama
    seperti hak mengubah tugas.
25. Apakah tugas yang belum Selesai boleh diarsipkan (misalnya dibatalkan)?
    Asumsi: **tidak** — hanya tugas berstatus Selesai yang bisa diarsipkan.

**Dari jawaban nomor 11 dan 13 (waktu)**
26. Zona waktu: asumsi **WIB (Asia/Jakarta)** tunggal untuk semua orang. Perlu
    dikoreksi kalau ada pengguna di WITA/WIT.
27. Apakah tanggal mulai harus lebih awal dari tenggat, dan apakah sistem harus
    menolak kalau terbalik? Asumsi: **menolak**.

**Dari jawaban nomor 15 dan 16 (berkas)**
28. Angka 50–100 MB per orang dipakai untuk merencanakan kapasitas disk, tapi
    **tidak ditegakkan** sebagai kuota. Apakah itu cukup, atau sistem harus
    benar-benar menolak unggahan orang yang sudah lewat jatah?
29. Lampiran folder: siapa yang boleh menghapusnya — pengunggahnya saja, atau
    semua anggota folder? Asumsi: **semua anggota folder**.

## Capabilities

### New Capabilities
- `user-auth`: pendaftaran oleh admin, login, sesi, dan dua peran (admin/anggota).
- `folder-management`: folder tim dan folder pribadi, keanggotaan folder, aturan
  siapa boleh melihat apa, dan perpindahan tugas saat seseorang keluar. Folder
  tidak dapat dihapus.
- `task-management`: siklus hidup tugas — buat, ubah, hapus, tetapkan PIC,
  tanggal mulai dan tenggat sampai ke jam, perpindahan status, dan pengarsipan
  tugas yang selesai.
- `task-board`: tampilan papan tiga kolom per folder, seret-lepas antar kolom,
  tampilan arsip, dan papan tersaring "Tugas Saya".
- `file-attachment`: unggah, daftar, unduh, dan hapus lampiran — baik pada tugas
  maupun langsung pada folder.

### Modified Capabilities
_(Tidak ada — `openspec/specs/` masih kosong, ini kemampuan pertama di repo.)_

## Impact

- `packages/shared` — semua tipe domain (`User`, `Folder`, `Task`, `TaskStatus`,
  `Attachment`, `Role`) didefinisikan di sini dan **hanya** di sini, sesuai
  aturan repo. Saat ini berkasnya masih kosong. `Task` membawa tanggal mulai,
  tenggat bertingkat jam, dan penanda arsip; `Attachment` bisa menempel pada
  tugas **atau** pada folder.
- `packages/api` — bertambah dari satu endpoint (`GET /api/health`) menjadi
  rute untuk auth, folder, tugas, dan lampiran; ditambah lapisan autentikasi
  dan pemeriksaan izin di setiap rute.
- `packages/web` — dari halaman kosong menjadi halaman login, daftar folder,
  papan Kanban, dan papan "Tugas Saya".
- **Penyimpanan data** — belum ada sama sekali di repo. Sudah diputuskan:
  **PostgreSQL**, diakses lewat driver `pg` tanpa ORM (`design.md` Keputusan 1).
  Konsekuensi operasional: aplikasi tidak lagi berdiri sendiri — ada proses basis
  data terpisah yang harus dipasang, dicadangkan, dan dirawat (menyentuh
  pertanyaan terbuka 18, 19, dan 20).
- **Dependensi baru** — `pg` (driver PostgreSQL), hashing kata sandi, token sesi,
  dan penanganan unggahan berkas.
- **Keamanan** — ini titik risiko terbesar. "Folder pribadi" dan "folder tim"
  berarti setiap permintaan ke API harus memeriksa izin di sisi server;
  menyembunyikan tombol di antarmuka saja tidak cukup.
