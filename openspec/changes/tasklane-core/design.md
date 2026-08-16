# Design — TaskLane Core

> Tanda **[ASUMSI]** di sini berarti keputusan teknis yang diambil karena klien
> belum menjawab. Tiap satunya bisa berubah kalau jawaban klien berbeda; yang
> paling mahal untuk diubah belakangan ditandai 🔴.

## Context

Repo ini praktis kosong: `packages/shared/src/index.ts` belum berisi tipe apa
pun, `packages/api/src/app.ts` hanya punya `GET /api/health`, dan
`packages/web/src/App.tsx` masih halaman kosong. **Tidak ada penyimpanan data
sama sekali** — tidak ada basis data, tidak ada ORM, tidak ada migrasi.

Dua batasan repo yang mengikat desain ini:

1. Tipe domain **hanya** boleh didefinisikan di `packages/shared`. API dan Web
   mengimpor dari sana, tidak pernah menyalinnya.
2. `npm run lint` menjalankan `tsc --noEmit` pada ketiga paket — kontrak tipe
   yang tidak cocok akan gagal di CI, bukan saat runtime.

Motivasi ada di `proposal.md`. Perilaku yang harus dipenuhi ada di
`specs/*/spec.md`. Dokumen ini hanya soal *bagaimana*.

## Goals / Non-Goals

**Goals:**
- Satu model izin yang dipakai seragam oleh kelima kemampuan, bukan pemeriksaan
  ad-hoc yang disebar di tiap rute.
- Penyimpanan yang bisa diganti tanpa menyentuh logika rute.
- Bentuk data yang membuat papan "Tugas Saya" murah — satu kueri, bukan
  mengambil semua folder lalu menyaring di sisi klien.

**Non-Goals (tingkat desain):**
- Bukan arsitektur untuk skala besar. Tidak ada cache, antrean, atau pemisahan
  layanan.
- Tidak ada lapisan abstraksi basis data yang generik. Satu implementasi saja.
- Tidak ada berbagi kode render antara server dan klien.

## Decisions

### 1. 🔴 Penyimpanan: PostgreSQL lewat driver `pg`

> **Riwayat keputusan.** Versi sebelumnya memilih SQLite (`better-sqlite3`)
> sebagai taruhan aman selama pertanyaan 1 dan 2 di proposal belum dijawab.
> Klien kemudian menjawab: **penggunanya banyak, dalam satu organisasi.**
> Jawaban itu membatalkan dasar pemilihan SQLite, jadi keputusan ini diganti
> sebelum baris kode pertama ditulis — bukan setelahnya.

**Kenapa SQLite gugur.** Yang membatasi SQLite bukan ukuran data, melainkan
tulis serentak: seluruh berkas hanya boleh punya **satu penulis pada satu
waktu**. Untuk aplikasi ini pola pemakaiannya justru padat tulis — kartu diseret
antar kolom, status berubah, tugas ditugaskan ulang. Dengan banyak orang memakai
papan bersamaan, permintaan tulis mengantre di kunci berkas dan gejalanya muncul
sebagai "papan terasa berat" atau galat *database is locked*, bukan sebagai
pesan yang jelas. Menambah mesin server tidak menolong: SQLite hidup di dalam
proses aplikasi, jadi dua instance aplikasi tidak bisa berbagi satu basis data
dengan aman.

**Yang dipilih.** PostgreSQL, diakses lewat driver `pg` dengan SQL yang ditulis
tangan — tanpa ORM. Postgres menangani banyak penulis sekaligus tanpa saling
mengunci seluruh basis data, dan tetap benar kalau nanti aplikasi dijalankan di
lebih dari satu instance di belakang penyeimbang beban.

*Alternatif yang dipertimbangkan:*

| Pilihan | Kenapa tidak |
|---|---|
| SQLite (`better-sqlite3`) | Pilihan sebelumnya. Satu penulis pada satu waktu, dan terikat pada satu proses aplikasi. Gugur begitu klien menjawab "penggunanya banyak". |
| MySQL / MariaDB | Sah secara teknis. Dilewati karena tidak ada infrastruktur MySQL yang sudah berjalan di sisi klien, jadi tidak ada keuntungan yang menutup biaya pindahnya. |
| Prisma / Drizzle (ORM) | Menghemat kode awal, tapi menambah dependensi besar plus lapisan migrasi dan pembangkit tipe tersendiri. Kueri di aplikasi ini sederhana dan jumlahnya sedikit; SQL langsung membuat setiap kueri terbaca apa adanya saat izin ditinjau — dan peninjauan izin adalah risiko terbesar di perubahan ini (Keputusan 3). |
| Data di memori | Hilang tiap server restart. Tidak layak bahkan untuk demo ke klien. |
| Berkas JSON | Rusak saat dua permintaan menulis bersamaan. |

**Yang ikut berubah karena keputusan ini.** Aplikasi tidak lagi berdiri sendiri.
Sebelumnya cukup menyalin satu berkas; sekarang ada proses basis data terpisah
yang harus dipasang, diberi kredensial, dicadangkan, dan dirawat. Ini beban
operasional nyata bagi klien, dan menyentuh pertanyaan terbuka 18, 19, dan 20 di
proposal (jalan di mana, data harus di Indonesia atau tidak, siapa yang merawat).

**Yang *tidak* berubah.** Klien menegaskan ini tetap satu organisasi, jadi tidak
ada entitas organisasi dan tidak ada kolom tenant di tabel mana pun. Skema di
Keputusan 4 utuh seperti semula.

### 2. Akses data lewat satu lapis repositori

Semua kueri dikumpulkan di satu tempat (`packages/api/src/repo/`), dan rute
tidak pernah menulis SQL. Ini yang membuat keputusan 1 bisa dibatalkan tanpa
menyentuh logika izin atau bentuk respons API — dan pergantian dari SQLite ke
PostgreSQL di atas adalah pembuktian pertamanya.

Dua hal yang mengikat karena Keputusan 1 sekarang PostgreSQL:

- SQL ditulis dalam dialek Postgres, dengan parameter bernomor (`$1`, `$2`),
  bukan `?`. Parameter tetap wajib — nilai tidak pernah dirangkai ke dalam string
  kueri.
- Koneksi diambil dari satu **connection pool** bersama, bukan koneksi baru per
  permintaan. Alamat basis data dibaca dari variabel lingkungan `DATABASE_URL`;
  kredensial tidak pernah masuk ke repo.

Operasi yang menulis lebih dari satu tabel — misalnya mengeluarkan anggota lalu
memindahkan PIC seluruh tugasnya, atau menghapus tugas beserta lampirannya —
dijalankan dalam satu transaksi, supaya kegagalan di tengah tidak meninggalkan
tugas yatim atau tugas tanpa PIC.

### 3. 🔴 Izin: satu fungsi penjaga, dipanggil di setiap rute

Ini titik risiko terbesar di seluruh perubahan. "Folder pribadi" hanya berarti
sesuatu kalau server benar-benar menolak — menyembunyikan tombol di antarmuka
tidak mengamankan apa pun.

Bentuknya: satu fungsi yang menjawab *"boleh tidak pengguna X menyentuh folder
F?"*, dipanggil sebagai langkah pertama di **setiap** rute yang menyentuh
folder, tugas, atau lampiran. Aturannya:

```
                  ┌──────────────────────────┐
   permintaan ──▶ │ 1. token sah?            │──▶ tidak ▶ 401
                  ├──────────────────────────┤
                  │ 2. akun masih aktif?     │──▶ tidak ▶ 401
                  ├──────────────────────────┤
                  │ 3. folder ada?           │──▶ tidak ▶ 404
                  ├──────────────────────────┤
                  │ 4. folder pribadi?       │
                  │      ya  → pemilik? ─────┼──▶ tidak ▶ 404  ← bukan 403
                  │      tim → anggota? ─────┼──▶ tidak ▶ 403
                  ├──────────────────────────┤
                  │ 5. operasi khusus admin? │──▶ bukan admin ▶ 403
                  └──────────────────────────┘
                             │ lolos
                             ▼
                        jalankan
```

Perhatikan langkah 4 dan bedanya dengan langkah 3. Folder tim yang bukan haknya
dijawab **403**: keberadaan folder tim memang bukan rahasia. Folder **pribadi**
milik orang lain dijawab **404**, sama persis seperti folder yang tidak ada —
karena membalas 403 sudah mengonfirmasi folder itu ada, dan bagi folder pribadi
keberadaannya sendiri adalah informasi yang tidak berhak diketahui orang lain,
termasuk admin. Rinciannya di Kasus Tepi 1.

Perhatikan langkah 3: admin **tidak** mendapat jalan pintas ke folder pribadi.
Ini bukan lagi asumsi — klien menjawab pertanyaan 5 dengan tegas: admin tidak
boleh melihat isi folder pribadi anggota. Jadi tidak ada cabang "kecuali admin"
di fungsi ini, dan setiap usulan menambahkannya nanti harus kembali ke klien
lebih dulu.

Satu akibat yang perlu disadari: admin **bisa** menjadi PIC tugas di dalam
folder pribadi orang lain — itu terjadi sendiri ketika pemiliknya dikeluarkan
atau dinonaktifkan (Keputusan 15). Penjaga ini tetap menolak admin membuka
folder pribadi tersebut, sehingga tugas warisan itu hanya terlihat lewat papan
"Tugas Saya" miliknya, bukan lewat isi folder. Perbedaan itu disengaja dan harus
diuji, karena di sinilah "admin tidak boleh lihat folder pribadi" paling mudah
bocor tanpa sengaja.

*Alternatif:* memeriksa izin di dalam kueri SQL (`WHERE folder_id IN (...)`).
Lebih cepat, tapi galatnya menjadi "hasil kosong" alih-alih 403, dan lubang izin
jadi jauh lebih sulit dilihat saat ditinjau.

### 4. Folder pribadi dan folder tim adalah satu tabel

Satu tabel `folders` dengan kolom `kind` (`pribadi` | `tim`) dan `owner_id`.
Bukan dua tabel terpisah. Nilai `kind` ditulis sama persis dengan `FolderKind` di
`packages/shared` — nilai yang tersimpan dan nilai pada tipe tidak pernah berbeda
ejaan, supaya tidak ada penerjemahan diam-diam di lapisan repositori.

Alasannya: tugas harus bisa berada di keduanya, dan papan "Tugas Saya" harus
menarik dari keduanya sekaligus. Dua tabel berarti setiap kueri tugas menjadi
`UNION`, dan setiap pemeriksaan izin ditulis dua kali — persis tempat lubang
keamanan muncul.

```
 users ──┬──< folder_members >──┬── folders ──< tasks
         │                      │      kind: pribadi | tim
         └──────────────────────┴──── owner_id      │
                                        │           │
              tasks.pic_id ─────────────┘ (nullable)│
                                                    │
                            attachments ────────────┘
                              folder_id XOR task_id
```

Folder pribadi = baris dengan `kind='pribadi'` dan tepat satu baris di
`folder_members`, yaitu pemiliknya sendiri. Dengan begitu satu kueri keanggotaan
melayani kedua jenis folder.

Kolom `tasks` yang perlu disebut karena jawaban klien: `pic_id` (nullable),
`start_at` dan `due_at` (keduanya titik waktu, nullable), serta `archived_at`
(nullable — lihat Keputusan 11). Tidak ada kolom `folder_id` yang bisa diubah:
folder induk ditetapkan saat tugas dibuat dan rute pengubahan tugas tidak pernah
menerimanya, karena klien menjawab tugas tidak boleh pindah folder.

### 5. Status sebagai enum di `packages/shared`, bukan tabel

Klien memilih tiga kolom tetap, jadi status adalah tipe union TypeScript, bukan
entitas berelasi. Nilai disimpan sebagai teks di kolom `tasks.status` dengan
`CHECK` constraint.

**Trade-off yang sudah diketuk klien.** Pertanyaan 14 dijawab: kolom tetap tiga,
dan penambahan kolom nanti dikerjakan developer lewat rilis baru — bukan lewat
pengaturan yang bisa diubah admin sendiri. Jawaban itu yang mempertahankan enum
di sini.

Yang perlu tetap diingat: jawaban "boleh ditambah sesuai kebutuhan" berarti
biayanya ditunda, bukan dihapus. Saat kolom "Review" benar-benar diminta, yang
terjadi bukan penambahan satu nilai — status berubah dari enum menjadi tabel
tersendiri, papan berubah dari tiga kolom tetap menjadi daftar kolom yang dibaca
dari data, dan seluruh tugas lama perlu dimigrasikan. Perkiraan kasar satu sampai
dua hari kerja. Kalau tanda-tanda permintaan itu muncul lebih dari sekali dalam
beberapa bulan pertama, keputusan ini yang pertama harus ditinjau ulang —
membangunnya sekali di awal jauh lebih murah daripada dua kali membongkar.

### 6. Sesi: token bertanda tangan, bukan sesi tersimpan [ASUMSI]

Token ditandatangani berisi `userId`, `role`, dan waktu kedaluwarsa 12 jam.
Server tidak menyimpan daftar sesi aktif.

**Akibat yang harus dipahami:** logout tidak benar-benar membatalkan token —
token yang sudah terlanjur dipegang tetap sah sampai kedaluwarsa. Untuk aplikasi
internal satu organisasi ini dapat diterima. Kalau klien menginginkan "keluarkan
perangkat ini sekarang", perlu tabel sesi.

Peran ikut di dalam token demi kepraktisan, tapi perubahan peran baru berlaku
setelah pengguna masuk kembali. Untuk operasi yang benar-benar sensitif, peran
dibaca ulang dari basis data, bukan dari token.

### 7. Kata sandi di-hash dengan bcrypt

Pilihan yang membosankan dan itu memang tujuannya. Tidak pernah menulis fungsi
hash sendiri, tidak pernah menyimpan kata sandi apa adanya.

### 8. Lampiran disimpan di disk, metadata di basis data

Klien menjawab pertanyaan 15 dan 18: perkiraan **50–100 MB per orang**, dan
aplikasi jalan **on-premise**. Untuk seratus orang itu berkisar 5–10 GB — angka
yang nyaman untuk disk server biasa. Keputusan menyimpan berkas di disk karena
itu bertahan, bukan lagi sebagai asumsi melainkan sebagai pilihan yang cocok
dengan angkanya.

Angka 50–100 MB dipakai untuk **merencanakan kapasitas**, bukan ditegakkan
sebagai kuota. Tidak ada kode yang menghitung total pemakaian seseorang lalu
menolak unggahan. Kalau klien ingin itu ditegakkan (pertanyaan tersisa 28), yang
dibutuhkan adalah penghitung per pengguna dan tempat menampilkannya — pekerjaan
tersendiri, bukan satu baris `if`.

Berkas ditulis ke direktori `uploads/` dengan nama acak, bukan nama aslinya;
nama asli hanya disimpan sebagai metadata di basis data. Ini mencegah dua
masalah sekaligus — tabrakan nama, dan nama berkas berbahaya yang keluar dari
direktori (`../../`).

Unduhan dilayani lewat rute API yang memeriksa izin lebih dulu, **bukan** dengan
menyajikan direktori `uploads/` sebagai berkas statis. Direktori statis berarti
siapa pun yang menebak URL bisa mengunduh — dan itu melanggar
`specs/file-attachment/spec.md`.

Batas 10 MB ditegakkan sebelum berkas ditulis ke disk, bukan setelah.

### 9. Papan "Tugas Saya" adalah kueri, bukan penyimpanan terpisah

Satu kueri: seluruh tugas dengan `pic_id = pengguna` dan `archived_at IS NULL`
yang folder-nya terdapat dalam daftar folder yang dapat ia akses. Tidak ada tabel
bayangan, tidak ada penyalinan data. Konsekuensinya, dua aturan berlaku dengan
sendirinya tanpa kode pembersih: "dikeluarkan dari folder → tugas hilang dari
Tugas Saya", dan "tugas diarsipkan → hilang dari papan mana pun".

### 10. Antarmuka: React tanpa pustaka pengelola state tambahan

Papan mengambil data saat halaman dimuat dan menyimpannya di state komponen.
Karena papan memang tidak menyegarkan sendiri (lihat `specs/task-board/spec.md`),
tidak ada yang perlu disinkronkan, dan pustaka pengelola state akan jadi beban
tanpa manfaat.

Seret-lepas memakai HTML Drag and Drop bawaan browser. Perpindahan diterapkan
optimistis di layar lebih dulu, lalu dikembalikan ke kolom asal kalau
penyimpanan gagal.

### 11. Arsip adalah kolom `archived_at`, bukan tabel terpisah

Klien menyebut "bucket terpisah". Secara tampilan memang terpisah, tapi secara
penyimpanan tidak: tugas terarsip tetap baris di tabel `tasks` dengan kolom
`archived_at` terisi. Papan menyaring `archived_at IS NULL`, tampilan arsip
menyaring kebalikannya.

Alasannya: tabel arsip terpisah berarti setiap tugas bisa berpindah tabel, dan
setiap kueri yang menyentuh tugas — termasuk lampiran, izin, dan "Tugas Saya" —
harus tahu tugas itu sedang di tabel mana. Itu menggandakan tempat munculnya
lubang izin, persis risiko yang paling dijaga di perubahan ini. Dengan satu
kolom, mengembalikan tugas dari arsip cukup mengosongkan `archived_at`, dan
lampiran tidak perlu ikut berpindah ke mana pun.

Konsekuensi yang jujur: tabel `tasks` tidak pernah menyusut. Untuk beban kerja
tim internal ini tidak bermasalah, apalagi karena ada indeks pada `folder_id`
dan `archived_at`.

### 12. Waktu disimpan UTC, ditampilkan WIB

Kolom `start_at` dan `due_at` bertipe `timestamptz` dan selalu berisi UTC. Server
tidak pernah menyimpan "jam dinding" tanpa zona. Konversi ke WIB dilakukan di
satu tempat di antarmuka.

Penanda terlambat dihitung dari perbandingan titik waktu, bukan perbandingan
tanggal — sesuai jawaban klien bahwa tenggat sampai ke jam. Akibatnya tugas
bertenggat pukul 10:00 sudah terlambat pukul 10:01, bukan besok paginya.

[ASUMSI] Satu zona waktu untuk semua orang. Kalau ternyata ada pengguna di
WITA/WIT, yang berubah hanya lapisan tampilan — data UTC-nya sudah benar. Inilah
alasan menyimpan UTC sejak awal meski sekarang hanya ada satu zona.

### 13. Lampiran tugas dan lampiran folder memakai satu tabel

Satu tabel `attachments` dengan `task_id` dan `folder_id` yang keduanya nullable,
ditambah `CHECK` constraint bahwa tepat satu di antaranya terisi. Bukan dua tabel.

Alasannya sama dengan Keputusan 4: pemeriksaan izin unduhan adalah kode yang
paling tidak boleh ditulis dua kali. Dengan satu tabel, satu rute unduhan
melayani keduanya — ia menemukan folder induknya (langsung, atau lewat tugas)
lalu memanggil fungsi penjaga yang sama.

Menghapus tugas ikut menghapus lampiran tugas itu. Karena folder tidak bisa
dihapus (Keputusan 14), lampiran folder tidak punya jalur penghapusan berantai
sama sekali — hanya dihapus satu per satu oleh anggota folder.

### 14. Folder tidak bisa dihapus, dan itu menyederhanakan banyak hal

Jawaban klien atas pertanyaan 9 mencabut satu fitur sekaligus seluruh risikonya.
Yang ikut hilang: rute hapus folder, penghapusan berantai tugas dan lampiran,
dialog konfirmasi yang menghitung isi folder, serta pembersihan berkas fisik saat
folder dihapus. Yang tersisa hanyalah penghapusan pada tingkat tugas dan lampiran.

Yang **tidak** ikut terjawab: folder yang sudah tidak terpakai akan menumpuk di
daftar folder selamanya, karena tidak ada arsip folder maupun cara
menyembunyikannya. Ini tercatat sebagai pertanyaan tersisa nomor 23 dan sengaja
tidak diisi diam-diam — kalau daftar folder jadi panjang setelah setahun, ini
sebabnya.

### 15. Tugas orang yang keluar berpindah ke admin yang mengeluarkan

Klien menjawab: tugas orang yang resign pindah dulu ke admin, lalu didelegasikan.
"Admin" bisa lebih dari satu orang, sementara satu tugas hanya boleh punya satu
PIC (jawaban pertanyaan 6) — jadi "pindah ke semua admin" tidak bisa dijalankan
apa adanya.

Yang dilakukan: `pic_id` diisi dengan **admin yang melakukan tindakan** — selalu
ada tepat satu, karena hanya admin yang bisa mengeluarkan anggota atau
menonaktifkan akun. Bersamaan dengan itu tugas ditandai `needs_delegation`,
sehingga admin lain tetap bisa melihat dan mengambil alih daftar pekerjaan yang
menunggu didelegasikan. Tanda itu hilang begitu PIC diganti ke orang lain.

Tanpa penanda tersebut, tugas warisan akan tercampur dengan pekerjaan admin itu
sendiri di papan "Tugas Saya", dan tidak ada cara membedakan mana yang benar-benar
tugasnya dan mana yang sedang dititipkan. Ini perbedaan kecil di basis data yang
menentukan apakah alur "delegasikan ulang" benar-benar terpakai atau terlupakan.

## Alternatif yang ditolak

Keputusan 1–15 menjelaskan apa yang dipilih. Tabel ini mengumpulkan apa yang
**tidak** dipilih, supaya alasan penolakan tidak perlu digali ulang saat ada yang
mengusulkannya kembali.

| Ditolak | Kenapa |
|---|---|
| **SQLite** | Satu penulis pada satu waktu, dan terikat pada satu proses aplikasi. Gugur begitu klien menjawab "penggunanya banyak" (Keputusan 1) |
| **MySQL/MariaDB** | Sah secara teknis, tapi klien tidak punya infrastruktur MySQL yang sudah berjalan, jadi tidak ada keuntungan yang menutup biaya pindahnya |
| **ORM (Prisma / Drizzle)** | Menghemat kode awal, tapi menambah lapisan migrasi dan pembangkit tipe tersendiri. Kueri di sini sedikit dan sederhana; SQL langsung membuat tiap kueri terbaca apa adanya saat izin ditinjau |
| **Memeriksa izin di dalam kueri SQL** | Lebih cepat, tapi galatnya menjadi "hasil kosong" alih-alih penolakan tegas, dan lubang izin jadi jauh lebih sulit terlihat (Keputusan 3) |
| **Dua tabel folder** (pribadi dan tim terpisah) | Setiap kueri tugas menjadi `UNION` dan setiap pemeriksaan izin ditulis dua kali (Keputusan 4) |
| **Tabel arsip terpisah** | Tugas berpindah tabel, sehingga setiap kueri yang menyentuh tugas harus tahu tugas itu ada di mana (Keputusan 11) |
| **Dua tabel lampiran** | Rute unduhan — kode yang paling tidak boleh ditulis dua kali — akan terduplikasi (Keputusan 13) |
| **Status sebagai tabel berelasi** | Klien mengunci tiga kolom tetap. Membayar di muka untuk fleksibilitas yang belum tentu dipakai (Keputusan 5) |
| **GraphQL** | Kliennya satu, kebutuhan datanya tetap, endpoint-nya sedikit. Menambah lapisan skema tanpa masalah yang dipecahkan |
| **Sesi tersimpan di basis data** | Memungkinkan "keluarkan perangkat ini sekarang", tapi menambah tabel dan satu kueri di setiap permintaan. Ditolak untuk v1 — konsekuensinya di Kasus Tepi 2 |
| **Penyimpanan objek (S3/MinIO)** | Benar bila aplikasi berjalan di lebih dari satu instance, tapi belum diperlukan pada satu instance on-premise. Ini jalur pindah, bukan pilihan sekarang |
| **Pustaka pengelola state di web** | Papan tidak menyegarkan sendiri, jadi tidak ada yang perlu disinkronkan (Keputusan 10) |
| **Server-side rendering** | Seluruh halaman ada di balik autentikasi; tidak ada yang perlu diindeks mesin pencari |
| **Antarmuka responsif / seluler** | Papan tiga kolom berdampingan memang tidak muat di layar ponsel. Bukan lingkup, bukan kelalaian |

## Model data

Seluruh tipe di bawah didefinisikan di `packages/shared` dan **hanya** di sana.
`packages/api` dan `packages/web` mengimpor, tidak pernah menyalin atau
mendefinisikan ulang. Kolom basis data ditulis `snake_case`; field pada tipe
ditulis `camelCase`. Pemetaan antara keduanya terjadi **hanya** di lapisan
repositori (Keputusan 2).

### Dua keputusan yang berlaku untuk semua entitas

**Identitas berupa UUID**, bukan bilangan berurutan. Pengenal muncul di URL
(`/tasks/:taskId`, `/attachments/:attachmentId`), dan bilangan berurutan
memungkinkan orang menebak sumber daya yang bukan haknya lalu menghitung berapa
banyak yang ada. Penjaga izin tetap menolak, tapi tidak ada gunanya memberi
peta. Biayanya: indeks sedikit lebih besar, dan itu tidak terasa pada ukuran ini.

**Nilai yang tersimpan berbahasa Indonesia**, sama persis dengan nilai pada tipe
di `packages/shared`. Antarmuka juga berbahasa Indonesia, termasuk seluruh pesan
galat. Satu bahasa dari basis data sampai layar berarti tidak ada tabel
penerjemahan yang harus dijaga tetap sinkron. Konsekuensinya disadari: kalau
suatu saat dibutuhkan antarmuka berbahasa Inggris, yang ditambahkan adalah
lapisan tampilan — nilai tersimpan tidak ikut berubah.

### Union type

- **`Role`** — `"admin"` | `"anggota"`
- **`FolderKind`** — `"pribadi"` | `"tim"`
- **`TaskStatus`** — `"belum_dikerjakan"` | `"sedang_dikerjakan"` | `"selesai"`

Ketiganya union type, bukan enum runtime dan bukan tabel. Nilainya disimpan
sebagai teks dengan `CHECK` constraint. Nama yang ditampilkan ("Belum
Dikerjakan") diturunkan di lapisan tampilan, bukan disimpan.

### `User`

| Field | Tipe | Catatan |
|---|---|---|
| `id` | `UserId` | UUID |
| `email` | `string` | Unik, disimpan huruf kecil |
| `name` | `string` | |
| `role` | `Role` | |
| `deactivatedAt` | `string \| null` | ISO-8601 UTC. Non-null berarti akun nonaktif |
| `createdAt` | `string` | |

Kata sandi **tidak** menjadi field pada `User`. Hash-nya hidup di kolom basis
data dan tidak pernah masuk ke tipe yang dibagi ke web — supaya tidak ada jalan
"tidak sengaja" mengirimkannya dalam respons.

### `Folder`

| Field | Tipe | Catatan |
|---|---|---|
| `id` | `FolderId` | |
| `name` | `string` | |
| `kind` | `FolderKind` | Tidak dapat diubah setelah dibuat |
| `ownerId` | `UserId` | Pemilik folder pribadi; pembuat folder tim |
| `createdAt` | `string` | |

Tidak ada `parentId` — folder rata. Tidak ada `deletedAt` — folder tidak dapat
dihapus, jadi tidak ada penghapusan lunak maupun keras (Keputusan 14).

### `FolderMember`

| Field | Tipe | Catatan |
|---|---|---|
| `folderId` | `FolderId` | Kunci utama gabungan bersama `userId` |
| `userId` | `UserId` | |
| `addedAt` | `string` | |

Folder pribadi juga punya tepat satu baris di sini, yaitu pemiliknya sendiri.

### `Task`

| Field | Tipe | Catatan |
|---|---|---|
| `id` | `TaskId` | |
| `folderId` | `FolderId` | **Tidak dapat diubah** setelah tugas dibuat |
| `title` | `string` | Tidak boleh kosong |
| `description` | `string \| null` | |
| `picId` | `UserId \| null` | Paling banyak satu orang |
| `status` | `TaskStatus` | |
| `startAt` | `string \| null` | Titik waktu ISO-8601 UTC |
| `dueAt` | `string \| null` | Titik waktu ISO-8601 UTC |
| `archivedAt` | `string \| null` | Non-null berarti terarsip |
| `needsDelegation` | `boolean` | Tugas warisan orang yang keluar (Keputusan 15) |
| `createdAt` | `string` | |
| `updatedAt` | `string` | |

`isOverdue` **bukan** field tersimpan. Ia diturunkan saat penyajian dari
`dueAt < sekarang && status !== "selesai"`. Menyimpannya berarti punya kolom yang
basi setiap detik.

### `Attachment`

| Field | Tipe | Catatan |
|---|---|---|
| `id` | `AttachmentId` | |
| `taskId` | `TaskId \| null` | Tepat satu dari `taskId`/`folderId` terisi |
| `folderId` | `FolderId \| null` | |
| `fileName` | `string` | Nama asli dari pengunggah, hanya metadata |
| `byteSize` | `number` | Maksimum 10 MB |
| `mimeType` | `string` | |
| `uploadedBy` | `UserId` | |
| `uploadedAt` | `string` | |

Nama berkas di disk **tidak** ada di tipe ini. Ia hanya diketahui lapisan
repositori; web tidak pernah menerimanya, sehingga tidak ada tautan yang bisa
ditebak dari respons API.

### Relasi dan integritas

```
 User ──1:N── Folder            (ownerId)
 User ──M:N── Folder            (lewat FolderMember)
 User ──1:N── Task              (picId, boleh kosong)
 Folder ──1:N── Task            (folderId, tetap seumur hidup tugas)
 Folder ──1:N── Attachment      (folderId, bila lampiran folder)
 Task ──1:N── Attachment        (taskId, bila lampiran tugas)
```

Yang ditegakkan basis data, bukan hanya kode aplikasi:

- `Attachment`: tepat satu dari `taskId`/`folderId` terisi.
- `Task.status` dan `Folder.kind`: dibatasi `CHECK` ke nilai yang sah.
- `Task.startAt <= Task.dueAt` bila keduanya terisi.
- Menghapus `Task` ikut menghapus `Attachment` miliknya.
- `Folder` tidak punya jalur penghapusan sama sekali.
- Indeks pada `Task.folderId`, `Task.picId`, dan `Task.archivedAt`.

## Kontrak API

Awalan seluruh rute `/api`, format JSON, autentikasi lewat header
`Authorization: Bearer <token>` pada semua rute kecuali `POST /api/auth/login`.

### Tipe tampilan

Beberapa respons membawa data turunan yang tidak ada di tabel. Tipe ini juga
hidup di `packages/shared`:

- **`TaskCard`** — `Task` ditambah `pic: UserSummary | null`, `isOverdue: boolean`,
  dan `folderName: string` (hanya terisi pada "Tugas Saya").
- **`UserSummary`** — `id`, `name`, `deactivatedAt` saja. E-mail tidak ikut karena
  tidak diperlukan untuk menampilkan.
- **`BoardView`** — `folder: Folder` ditambah tiga daftar `TaskCard`, satu per
  status, sudah terurut dari server.

`BoardView` mengirim papan **dalam satu permintaan**. Web tidak pernah memanggil
tiga kali lalu menggabungkan sendiri.

### Autentikasi dan akun

| Metode | Rute | Request | Response | Akses |
|---|---|---|---|---|
| POST | `/auth/login` | `LoginRequest` (`email`, `password`) | `LoginResponse` (`token`, `user`) | publik |
| GET | `/me` | — | `User` | terautentikasi |
| GET | `/users` | — | `UserSummary[]` | admin |
| POST | `/users` | `CreateUserRequest` (`email`, `name`, `role`, `password`) | `User` | admin |
| POST | `/users/:userId/deactivate` | — | `User` | admin |

Tidak ada endpoint keluar (*logout*). Token tidak tersimpan di server, jadi
keluar berarti web membuang tokennya sendiri (Keputusan 6, Kasus Tepi 2).

### Folder

| Metode | Rute | Request | Response | Akses |
|---|---|---|---|---|
| GET | `/folders` | — | `Folder[]` | terautentikasi |
| POST | `/folders` | `CreateFolderRequest` (`name`, `kind`) | `Folder` | anggota (pribadi) / admin (tim) |
| GET | `/folders/:folderId` | — | `Folder` | anggota folder |
| PATCH | `/folders/:folderId` | `UpdateFolderRequest` (`name`) | `Folder` | admin (tim) / pemilik (pribadi) |
| GET | `/folders/:folderId/members` | — | `UserSummary[]` | anggota folder |
| POST | `/folders/:folderId/members` | `AddMemberRequest` (`userId`) | `UserSummary[]` | admin |
| DELETE | `/folders/:folderId/members/:userId` | — | `RemoveMemberResponse` (`members`, `reassignedTaskCount`) | admin |

**Tidak ada `DELETE /folders/:folderId`.** Ketiadaannya disengaja dan diuji:
permintaan ke rute itu menghasilkan `404` karena rutenya memang tidak pernah
didaftarkan.

`RemoveMemberResponse` menyertakan `reassignedTaskCount` supaya antarmuka bisa
mengatakan "3 tugas berpindah kepada Anda" alih-alih memindahkannya diam-diam.

### Tugas dan papan

| Metode | Rute | Request | Response | Akses |
|---|---|---|---|---|
| GET | `/folders/:folderId/board` | — | `BoardView` | anggota folder |
| GET | `/folders/:folderId/archive` | — | `TaskCard[]` | anggota folder |
| POST | `/folders/:folderId/tasks` | `CreateTaskRequest` (`title`, `description?`, `picId?`, `startAt?`, `dueAt?`) | `Task` | anggota folder |
| GET | `/tasks/:taskId` | — | `TaskDetail` (`Task` + `pic` + `attachments`) | anggota folder |
| PATCH | `/tasks/:taskId` | `UpdateTaskRequest` (`title?`, `description?`, `picId?`, `startAt?`, `dueAt?`) | `Task` | anggota folder |
| PATCH | `/tasks/:taskId/status` | `UpdateStatusRequest` (`status`) | `Task` | anggota folder |
| POST | `/tasks/:taskId/archive` | — | `Task` | anggota folder |
| POST | `/tasks/:taskId/unarchive` | — | `Task` | anggota folder |
| DELETE | `/tasks/:taskId` | — | `204 No Content` | anggota folder |
| GET | `/my-tasks` | — | `BoardView` tanpa `folder`, tiap kartu membawa `folderName` | terautentikasi |

`UpdateTaskRequest` **tidak memiliki** field `folderId`. Ketiadaannya adalah
kontraknya: tugas tidak dapat dipindah folder. Bila `folderId` tetap dikirim,
permintaan ditolak — bukan diabaikan diam-diam.

Pengosongan nilai dilakukan dengan mengirim `null` secara eksplisit
(`picId: null`); field yang **tidak dikirim** berarti "jangan diubah". Perbedaan
ini ditegaskan karena keduanya mudah tertukar dan akibatnya senyap.

### Lampiran

| Metode | Rute | Request | Response | Akses |
|---|---|---|---|---|
| GET | `/tasks/:taskId/attachments` | — | `Attachment[]` | anggota folder |
| POST | `/tasks/:taskId/attachments` | `multipart/form-data`, satu berkas | `Attachment` | anggota folder |
| GET | `/folders/:folderId/attachments` | — | `Attachment[]` | anggota folder |
| POST | `/folders/:folderId/attachments` | `multipart/form-data`, satu berkas | `Attachment` | anggota folder |
| GET | `/attachments/:attachmentId/download` | — | aliran berkas | anggota folder induk |
| DELETE | `/attachments/:attachmentId` | — | `204 No Content` | anggota folder |

Unduhan **selalu** lewat rute ini; direktori `uploads/` tidak pernah disajikan
sebagai berkas statis (Keputusan 8).

### Bentuk sukses

Respons sukses mengembalikan **objek sumber daya itu sendiri**, tanpa pembungkus
`{ data: ... }`. Tidak ada metadata tingkat respons yang perlu dibawa (tidak ada
paginasi di v1), jadi pembungkus hanya menambah satu lapis yang harus dibuka di
setiap pemanggilan. Daftar dikembalikan sebagai array polos.

### Bentuk error yang seragam

**Setiap** kegagalan dari **setiap** endpoint mengembalikan bentuk yang sama —
tipe `ApiError` di `packages/shared`:

| Field | Tipe | Catatan |
|---|---|---|
| `error.code` | `ApiErrorCode` | Union tertutup, lihat bagian berikutnya |
| `error.message` | `string` | Bahasa Indonesia, layak ditampilkan ke pengguna |
| `error.details` | `FieldError[] \| null` | Hanya terisi untuk kegagalan validasi |
| `error.requestId` | `string` | Untuk mencocokkan dengan log server |

`FieldError` berisi `field` dan `message`. Ini satu-satunya tempat galat per
field muncul; tidak ada endpoint yang punya bentuk galat khusus miliknya sendiri.

Konsekuensi yang membuat aturan ini sepadan: web hanya perlu **satu** penerjemah
galat dan tidak pernah menebak bentuk dari kode status HTTP saja. Bila suatu saat
ada endpoint yang mengembalikan bentuk lain, itu cacat — bukan gaya berbeda.

## Penanganan error

`ApiErrorCode` adalah union tertutup di `packages/shared`. Web boleh bercabang
atas nilainya; kode di luar daftar ini tidak pernah dikirim.

| Kode | HTTP | Kapan dipakai |
|---|---|---|
| `UNAUTHENTICATED` | 401 | Token tidak ada atau tidak sah |
| `TOKEN_EXPIRED` | 401 | Token lewat 12 jam. Dipisah supaya web bisa membedakan "belum masuk" dari "sesi habis" |
| `ACCOUNT_DEACTIVATED` | 401 | Token masih sah tapi akunnya sudah dinonaktifkan |
| `FORBIDDEN` | 403 | Terautentikasi, tapi bukan anggota folder tim atau bukan admin pada operasi khusus admin |
| `NOT_FOUND` | 404 | Sumber daya tidak ada — **atau** ada tapi keberadaannya tidak boleh dikonfirmasi (Kasus Tepi 1) |
| `VALIDATION_FAILED` | 422 | Judul kosong, status di luar daftar, waktu tidak sah, `startAt` melewati `dueAt`, field tak dikenal seperti `folderId` pada pengubahan tugas. `details` selalu terisi |
| `EMAIL_TAKEN` | 409 | Membuat akun dengan e-mail yang sudah terdaftar |
| `PIC_NOT_MEMBER` | 422 | PIC yang ditetapkan bukan anggota folder tugas itu |
| `PIC_DEACTIVATED` | 422 | PIC yang ditetapkan akunnya sudah nonaktif |
| `TASK_NOT_COMPLETED` | 409 | Mengarsipkan tugas yang statusnya belum "selesai" |
| `OPERATION_NOT_SUPPORTED` | 409 | Operasi yang memang tidak pernah ada: memindahkan tugas antar folder, menghapus folder, admin mengeluarkan dirinya sendiri, menonaktifkan admin terakhir |
| `FILE_TOO_LARGE` | 413 | Berkas melebihi 10 MB. Ditegakkan **sebelum** berkas ditulis ke disk |
| `INTERNAL` | 500 | Segala yang tidak terduga. Pesannya umum; rinciannya hanya masuk log |

Empat aturan yang berlaku untuk semua:

1. **Kredensial salah tidak pernah membedakan** antara "e-mail tidak terdaftar"
   dan "kata sandi salah". Keduanya `UNAUTHENTICATED` dengan pesan yang sama.
   Membedakannya berarti memberi tahu penyerang e-mail mana yang terdaftar.
2. **`INTERNAL` tidak pernah membawa detail teknis** — tanpa pesan basis data,
   tanpa jejak tumpukan. `requestId` yang menghubungkannya ke log.
3. **Kegagalan izin diperiksa sebelum validasi bentuk.** Kalau tidak, pesan
   validasi bisa membocorkan keberadaan sumber daya kepada yang tidak berhak.
4. **Galat ditegakkan di server**, bukan hanya dicegah di antarmuka.

## Tampilan

Saat ini `packages/web/src/` hanya berisi `App.tsx`, `main.tsx`, dan `style.css` —
struktur di bawah adalah yang perlu dibuat, bukan yang sudah ada. Bagian ini
hanya menyebut **apa** yang dibutuhkan dan **kenapa**; bentuk kodenya bukan
urusan dokumen ini.

### Halaman

| Berkas | Isi | Spec yang dipenuhi |
|---|---|---|
| `pages/LoginPage.tsx` | Masuk dengan email dan kata sandi | `user-auth` |
| `pages/FolderListPage.tsx` | Daftar folder tim dan folder pribadi, terpisah. Tanpa tindakan hapus folder di mana pun | `folder-management` |
| `pages/BoardPage.tsx` | Papan tiga kolom untuk satu folder | `task-board` |
| `pages/MyTasksPage.tsx` | Papan "Tugas Saya" lintas folder | `task-board` |
| `pages/ArchivePage.tsx` | Arsip per folder, dengan tindakan mengembalikan tugas ke papan | `task-board` |
| `pages/AdminUsersPage.tsx` | Khusus admin: buat akun, nonaktifkan akun | `user-auth` |
| `pages/FolderMembersPage.tsx` | Khusus admin: tambah dan keluarkan anggota folder tim | `folder-management` |

### Komponen

| Berkas | Tanggung jawab |
|---|---|
| `components/AppShell.tsx` | Rangka halaman: navigasi ke Folder, Tugas Saya, dan menu admin; tombol keluar |
| `components/RequireAuth.tsx` | Penjaga rute di sisi klien. **Bukan** pengaman — server tetap satu-satunya yang menolak (Keputusan 3); ini hanya supaya pengguna tidak melihat halaman kosong |
| `components/Board.tsx` | Menyusun tiga kolom dan membagi tugas menurut statusnya |
| `components/BoardColumn.tsx` | Satu kolom: judul, jumlah kartu, area jatuh untuk seret-lepas |
| `components/TaskCard.tsx` | Satu kartu tugas |
| `components/TaskDetailDialog.tsx` | Membuat dan mengubah tugas: judul, deskripsi, PIC, tanggal mulai, tenggat; tempat lampiran tugas ditampilkan |
| `components/AttachmentPanel.tsx` | Daftar, unggah, unduh, hapus lampiran. Dipakai dua kali: pada dialog tugas dan pada halaman folder |
| `components/DueDateBadge.tsx` | Menampilkan tenggat beserta jam dan menandai terlambat |
| `components/ConfirmDialog.tsx` | Konfirmasi tindakan merusak — hanya dipakai untuk hapus tugas dan hapus lampiran |
| `components/EmptyState.tsx` | Keadaan kosong dengan pesan yang bisa diganti |
| `components/LoadingState.tsx` | Keadaan sedang memuat |
| `components/ErrorState.tsx` | Keadaan gagal memuat, berikut tombol coba lagi |

### Berkas pendukung

| Berkas | Tanggung jawab |
|---|---|
| `api/client.ts` | Satu-satunya tempat permintaan HTTP dibuat; menyisipkan token dan mengarahkan ke halaman masuk saat menerima 401 |
| `auth/session.ts` | Menyimpan dan membaca token sesi |
| `format/datetime.ts` | Satu-satunya tempat UTC diubah menjadi WIB dan sebaliknya (Keputusan 12) |
| `styles/tokens.css` | Token warna, huruf, jarak, dan sudut dari standar visual di bawah. Satu-satunya tempat nilai mentah boleh ditulis |

Dua berkas terakhir sengaja dijadikan satu titik. Konversi waktu yang tersebar
di banyak komponen adalah cara termudah menghasilkan tenggat yang tampil berbeda
di dua tempat pada halaman yang sama.

### Stack teknologi

**Yang dipertahankan.** Vite + React 18 + TypeScript, sesuai
`packages/web/package.json` saat ini. Mengganti kerangka hanya demi kemiripan
visual adalah biaya tanpa hasil.

**Yang ditambahkan:**

| Kebutuhan | Pilihan | Kenapa ini |
|---|---|---|
| Sistem gaya | **Tailwind CSS**, dipasang lokal lewat PostCSS | Desain acuan **sudah** ditulis dengan Tailwind. Token dari acuan dipindahkan apa adanya ke konfigurasi, sehingga kemiripan datang dari nilai yang sama — bukan dari menyamakan dengan mata |
| Plugin Tailwind | `@tailwindcss/forms` | Dipakai di acuan; tanpa itu kolom isian terlihat berbeda |
| Huruf | **Inter**, di-*bundle* lokal | Acuan memakai Inter |
| Ikon | **Material Symbols Outlined**, di-*bundle* lokal | Memakai keluarga ikon lain langsung terlihat berbeda |
| Rute halaman | `react-router-dom` | Ada tujuh halaman dan tautan yang perlu bisa disalin |

**On-premise: semua aset dimuat lokal, bukan dari CDN.** Berkas acuan memuat
Tailwind, Inter, dan Material Symbols dari CDN Google. Untuk TaskLane itu tidak
ditiru, karena tiga alasan yang semuanya berasal dari jawaban klien
"on-premise":

1. Server klien belum tentu punya akses internet keluar. Aplikasi yang
   tampilannya rusak tanpa internet adalah kegagalan yang tidak perlu.
2. Setiap pemuatan dari CDN memberi tahu pihak ketiga kapan dan dari mana
   aplikasi internal dibuka.
3. Tailwind versi CDN menyusun gaya di peramban saat halaman dibuka — lebih
   lambat, dan tidak membuang kelas yang tidak terpakai.

Semua aset ikut dalam hasil build dan dilayani dari server yang sama.

**Yang ditolak untuk lapisan UI:**

| Ditolak | Kenapa |
|---|---|
| **Tailwind lewat CDN** (seperti di berkas acuan) | Butuh internet saat halaman dibuka, lebih lambat, tidak membuang kelas tak terpakai |
| **Google Fonts lewat CDN** | Alasan yang sama, ditambah kebocoran informasi ke pihak ketiga |
| **Pustaka komponen jadi** (MUI, Ant Design, Chakra) | Masing-masing membawa sistem tokennya sendiri yang akan bertengkar dengan token acuan. Menyamakan tampilannya justru lebih mahal daripada membangun dari token |
| **Pustaka seret-lepas** (dnd-kit, react-beautiful-dnd) | HTML Drag and Drop bawaan sudah cukup; tidak ada penyusunan ulang di dalam kolom di v1 |
| **CSS-in-JS** (styled-components, Emotion) | Menambah biaya saat berjalan untuk masalah yang sudah diselesaikan Tailwind |

Mode gelap dan tampilan responsif juga tidak dikerjakan, tapi keduanya adalah
keputusan lingkup — bukan pemilihan pustaka — jadi alasannya ada di
*Yang tidak dikerjakan di v1* di bawah. Satu catatan teknis yang relevan di sini:
token ditulis sebagai variabel meski mode gelap tidak dibuat, supaya
penambahannya nanti bukan penulisan ulang.

### Standar visual

Acuannya adalah desain Stitch **"Corporate Task Management Suite" → layar
"Kanban Dashboard - TaskFlow Enterprise"** (project `3576116041806007438`,
screen `d5b96465ee2042d19a7e01cac1153aa5`). Yang diambil dari sana adalah
**bahasa visualnya** — token warna, huruf, jarak, dan anatomi komponen — bukan
daftar fiturnya. Pemisahan itu dijelaskan di bawah, dan penting: layar acuan
memuat beberapa hal yang justru sudah tercatat sebagai Non-Goal.

**Huruf.** Inter untuk seluruh antarmuka. Tujuh tingkat, dipakai apa adanya
tanpa menambah ukuran baru:

| Nama | Ukuran / tinggi baris | Bobot | Dipakai untuk |
|---|---|---|---|
| `headline-lg` | 32 / 40 px, tracking −0.02em | 700 | Judul halaman |
| `headline-md` | 20 / 28 px, tracking −0.01em | 600 | Judul dialog dan bagian |
| `body-lg` | 16 px | 400 | Teks panjang |
| `body-md` | 14 / 20 px | 400 | Teks umum, deskripsi |
| `data-tabular` | 14 / 20 px | 500 | Judul kartu dan angka |
| `label-md` | 12 / 16 px, tracking 0.05em | 600 | Label, penanda, nama kolom |
| `headline-lg-mobile` | 24 / 32 px | 700 | Tidak dipakai di v1 (desktop saja) |

**Jarak.** Skala tetap, tidak ada nilai di luar daftar ini:
`base` 4px · `xs` 8px · `sm` 12px · `md` 16px · `lg` 24px · `xl` 32px ·
`gutter` 24px · margin halaman desktop 40px.

**Sudut.** `DEFAULT` 4px untuk penanda kecil · `lg` 8px untuk kartu ·
`xl` 12px untuk wadah kolom · `full` untuk avatar dan pil.

**Warna.** Palet Material-style dari acuan. Yang benar-benar dipakai di v1:

| Peran | Nilai | Dipakai untuk |
|---|---|---|
| `background` / `surface` | `#f7f9fb` | Latar halaman |
| `surface-container-lowest` | `#ffffff` | Kartu tugas, dialog |
| `surface-container-low` | `#f2f4f6` | Wadah kolom (dengan transparansi 50%) |
| `surface-container` | `#eceef0` | Penanda kecil, latar tombol pasif |
| `primary` | `#000000` | Teks utama, judul kartu |
| `on-surface-variant` | `#45464d` | Teks sekunder, ikon |
| `secondary` | `#0051d5` | Tautan dan tindakan utama |
| `outline` / `outline-variant` | `#76777d` | Garis batas dan pemisah |
| `error` | `#ba1a1a` | **Penanda terlambat** dan pesan galat |
| `error-container` | `#ffdad6` | Latar penanda terlambat |

`error` sengaja diberi peran ganda. Di acuan, warna itu hanya untuk galat; di
TaskLane ia juga menandai tenggat yang lewat — satu-satunya akibat dari tenggat
lewat menurut spec. Tidak ada warna baru yang ditambahkan untuk itu.

**Ikon.** Material Symbols Outlined, ukuran 16px di dalam teks dan 20px untuk
tindakan. Satu keluarga ikon saja.

**Rangka halaman.** Sidebar kiri tetap selebar 256px berisi navigasi utama, dan
di kakinya Arsip serta tombol utama "Buat Tugas". Header atas berisi judul
halaman dan tindakan halaman. Area papan mengisi sisanya dan bergulir mendatar
bila kolomnya melebihi lebar layar — halaman itu sendiri tidak bergulir mendatar.

**Anatomi kolom.** Wadah `rounded-xl` berlatar `surface-container-low/50`, padding
`sm`, dengan kepala berisi nama kolom, penghitung jumlah kartu, dan menu `⋯`.
Kartu di dalamnya berjarak `sm`, dan di kaki kolom ada tindakan "Tambah Tugas".
Isi kolom bergulir vertikal sendiri.

**Anatomi kartu.** Latar putih, `rounded-lg`, padding `sm`, garis tepi tipis,
bayangan halus yang menguat saat disentuh penunjuk, dan **garis tebal 4px di sisi
kiri**. Di acuan garis kiri itu menyatakan prioritas; di TaskLane ia dipakai
untuk **status terlambat** — merah bila terlambat, netral bila tidak. Kaki kartu
dipisahkan garis tipis dan memuat tenggat di kiri serta avatar PIC di kanan.

### Yang diadopsi dan yang dibuang dari acuan

Layar acuan adalah produk yang lebih besar dari TaskLane v1. Yang berikut ini ada
di sana dan **tidak** ikut diadopsi, karena bertentangan dengan jawaban klien atau
sudah tercatat sebagai Non-Goal:

| Di acuan | Alasan tidak diadopsi |
|---|---|
| Empat kolom (Backlog, In Progress, In Review, Done) | Klien mengunci **tiga** kolom (jawaban 14). Yang diambil hanya bentuk kolomnya, bukan jumlahnya |
| Penanda prioritas Low/Medium/High | Non-Goal: label dan prioritas |
| Penghitung waktu `0h / 2h` dan bilah kemajuan | Non-Goal: pencatatan waktu kerja |
| Baris filter (Assignee, Priority, Due Date) | Tidak dikerjakan di v1 |
| Pencarian global di header | Non-Goal |
| Lonceng notifikasi berikut tandanya | Non-Goal — ini yang paling ditekankan di proposal |
| Menu Analytics | Non-Goal: laporan dan grafik |
| Tombol Share, label "Enterprise Tier" | Non-Goal: berbagi ke luar organisasi, langganan berbayar |
| Kode tugas `TSK-101`, "Sprint 14" | Tidak pernah ada di spec |
| Deskripsi dua baris di kartu | Tempatnya di dialog rincian, bukan di kartu |

Sebaliknya, ada empat hal yang **wajib ada** menurut spec tetapi tidak punya
padanan di acuan, jadi bentuknya diturunkan dari token di atas dan bukan disalin:
pemisahan folder tim dan folder pribadi, penanda terlambat, penanda "perlu
didelegasikan", dan tenggat yang menampilkan jam.

Satu hal yang perlu disepakati sebelum antarmuka dikerjakan: kalau yang klien
inginkan sebenarnya adalah **layar acuan itu apa adanya** — lengkap dengan
prioritas, timesheet, notifikasi, dan empat kolom — maka yang berubah bukan
bagian ini, melainkan lingkup di `proposal.md`. Mengadopsi tampilannya saja,
seperti yang ditulis di sini, menghasilkan aplikasi yang **terlihat** seperti
acuan tetapi tidak memiliki sebagian besar fiturnya. Perbedaan itu harus
ditunjukkan ke klien saat demo pertama, bukan ditemukan sendiri olehnya.

### Tata letak papan

Tiga kolom berdampingan dengan urutan tetap dan lebar sama:
**Belum Dikerjakan · Sedang Dikerjakan · Selesai**. Urutan tidak pernah berubah
dan kolom tidak bisa ditambah dari antarmuka (Keputusan 5). Judul kolom disertai
jumlah kartu di dalamnya. Kolom memanjang ke bawah dan bergulir sendiri bila
kartunya banyak; halaman tidak bergulir mendatar.

Isi satu kartu:

- **Judul tugas** — selalu ada.
- **PIC** — nama orangnya, atau penanda "belum ditugaskan".
- **Tenggat** — tanggal **dan jam**, ditampilkan sebagai WIB. Tidak muncul kalau
  tugasnya memang tanpa tenggat.
- **Penanda terlambat** — garis kiri kartu berubah menjadi `error` dan tenggatnya
  ditampilkan di atas `error-container`. Ini satu-satunya akibat dari tenggat yang
  lewat: kartu tidak berpindah, statusnya tidak berubah, dan tidak ada
  pemberitahuan. Warna tidak boleh menjadi satu-satunya pembeda — tenggat yang
  lewat juga diberi ikon, supaya masih terbaca oleh pengguna yang sulit
  membedakan warna.
- **Penanda "perlu didelegasikan"** — hanya pada tugas warisan orang yang keluar
  (Keputusan 15). Muncul di papan "Tugas Saya" milik admin.
- **Nama folder asal** — **hanya** di papan "Tugas Saya"; di papan folder ini
  mubazir karena semua kartunya berasal dari folder yang sama.
- **Tombol Arsipkan** — hanya pada kartu berstatus Selesai, dan dibuat lebih
  menonjol daripada tombol hapus.

Tanggal mulai sengaja **tidak** ditaruh di kartu. Kartu yang memuat judul, PIC,
tenggat, dua penanda, dan nama folder sudah padat; tanggal mulai adalah data yang
dibaca saat merencanakan, bukan saat memindai papan. Tempatnya di dialog rincian.

### Keadaan yang harus ditangani

Tiap tampilan yang mengambil data punya empat keadaan, dan ketiga keadaan
non-normal ini yang biasanya terlupakan sampai muncul saat demo:

- **Sedang memuat** — papan menampilkan kerangka kolom kosong, bukan halaman
  putih. Tanpa ini, papan yang lambat terlihat seperti papan yang benar-benar
  kosong, dan itu dua hal yang sangat berbeda bagi pengguna.
- **Gagal memuat** — pesan yang menyebut apa yang gagal, berikut tombol coba
  lagi. Kegagalan MUST NOT ditampilkan sebagai papan kosong. Khusus 401,
  penanganannya bukan pesan galat melainkan pengalihan ke halaman masuk.
- **Kolom kosong** — kolom tetap tampil dengan judulnya, hanya isinya yang
  kosong. Kolom tidak pernah disembunyikan meski tidak ada kartunya, karena kolom
  itu juga area jatuh untuk seret-lepas.
- **Seluruh papan kosong** — berbeda dari kolom kosong: tiga kolom kosong disertai
  ajakan membuat tugas pertama. Papan "Tugas Saya" yang kosong dan arsip yang
  kosong punya pesannya sendiri, karena penyebabnya berbeda dan "buat tugas
  pertama" akan menyesatkan di sana.

Di luar pemuatan awal, ada dua keadaan lagi yang khas papan ini:

- **Perpindahan kartu gagal disimpan** — kartu sudah pindah lebih dulu secara
  optimistis (Keputusan 10), jadi saat penyimpanan gagal kartu harus kembali ke
  kolom asal **dan** galatnya diberitahukan. Kartu yang diam-diam melompat balik
  tanpa penjelasan lebih membingungkan daripada galat.
- **Unggahan ditolak** — berkas lebih dari 10 MB ditolak sebelum terkirim, dengan
  menyebut batasnya. Bukan dibiarkan terunggah lalu gagal di server.

### Yang tidak dikerjakan di v1

Yang berikut ini bukan kelalaian, melainkan keputusan:

- **Tampilan responsif dan tampilan seluler.** Dirancang untuk layar desktop.
  Papan tiga kolom berdampingan memang tidak muat di layar ponsel.
- **Penyegaran otomatis.** Papan menampilkan keadaan saat dimuat. Perubahan orang
  lain baru terlihat setelah memuat ulang.
- **Pengurutan dan penyaringan.** Tidak ada penyusunan ulang kartu di dalam kolom
  dengan seret-lepas, dan tidak ada penyaringan papan menurut PIC atau tenggat.
  Urutan kartu ditentukan server dan tetap.
- **Pencarian.** Tidak ada pencarian tugas, baik di dalam folder maupun lintas
  folder.
- **Pratinjau lampiran.** Berkas hanya bisa diunduh, tidak dilihat di dalam
  aplikasi.
- **Mode gelap, kustomisasi tema, dan pilihan bahasa.**
- **Pemberitahuan dalam aplikasi.** Tidak ada lonceng, penghitung, atau tanda
  merah — termasuk untuk tugas yang menunggu didelegasikan. Satu-satunya cara
  admin mengetahuinya adalah membuka papan "Tugas Saya" sendiri.

Satu batasan yang perlu disebut terang-terangan karena tidak terlihat sebagai
fitur yang hilang: **seret-lepas tidak punya alternatif papan ketik.** Perpindahan
status hanya bisa dilakukan dengan tetikus. Bagi pengguna yang tidak dapat
memakai tetikus, memindahkan tugas menjadi tidak mungkin — bukan sekadar tidak
nyaman. Menambahkan cara lain (misalnya mengubah status dari dialog rincian)
adalah pekerjaan kecil bila diputuskan sekarang, dan jauh lebih besar bila
diputuskan setelah papan selesai.

## Kasus tepi

Delapan belas keadaan yang mudah terlewat sampai muncul di produksi. Nomornya
dirujuk dari bagian Kontrak API dan Penanganan Error.

**1. Folder pribadi milik orang lain dijawab `NOT_FOUND`, bukan `FORBIDDEN`.**
Membalas 403 berarti mengonfirmasi folder itu ada. Untuk folder tim itu tidak
masalah — keanggotaannya memang diketahui admin. Untuk folder **pribadi**,
keberadaannya sendiri adalah informasi yang tidak berhak diketahui orang lain,
termasuk admin. Karena itu `folder-management/spec.md` menyebut "tidak
ditemukan", bukan "galat otorisasi", khusus untuk folder pribadi.

**2. Keluar tidak benar-benar membatalkan token.** Token bertanda tangan tanpa
daftar sesi di server. Menekan "keluar" hanya membuang token di sisi web; token
yang sudah terlanjur disalin tetap sah sampai 12 jam. Untuk aplikasi internal ini
dapat diterima — tapi "keluarkan perangkat ini sekarang" bukan sesuatu yang bisa
dijanjikan di v1.

**3. Penonaktifan akun tidak instan lewat token saja.** Peran dan identitas ada
di dalam token, jadi akun yang baru dinonaktifkan masih memegang token yang tanda
tangannya sah. Karena itu status nonaktif **dibaca ulang dari basis data pada
setiap permintaan**. Biayanya satu kueri ringan per permintaan, dan itu harga
yang dibayar supaya "nonaktifkan akun" berlaku seketika.

**4. Admin menjadi PIC di folder pribadi orang lain.** Ketika pemilik folder
pribadi dinonaktifkan, tugasnya berpindah ke admin — padahal admin tidak boleh
melihat isi folder itu. Akibatnya tugas tersebut muncul di "Tugas Saya" milik
admin, tetapi membuka foldernya tetap ditolak. Ini disengaja, dan justru di
sinilah aturan "admin tidak boleh lihat folder pribadi" paling mudah bocor tanpa
sengaja. Wajib ada uji khusus.

**5. Dua orang mengubah tugas yang sama.** Tidak ada penguncian dan tidak ada
deteksi konflik. Perubahan terakhir yang tersimpan menang, tanpa peringatan.
Papan juga tidak menyegarkan sendiri. Harus diperagakan saat demo, bukan
ditemukan klien sendiri.

**6. Tenggat tepat pada saat ini juga.** `isOverdue` benar bila `dueAt` **lebih
awal** dari waktu sekarang. Tugas yang tenggatnya persis sekarang belum
terlambat — supaya tidak ada tugas yang berkedip terlambat karena selisih
milidetik.

**7. Waktu dihitung server, bukan peramban.** Jam peramban bisa salah atau
sengaja diubah, dan tugas yang terlihat terlambat di satu layar tapi tidak di
layar lain akan dilaporkan sebagai bug.

**8. PIC dikeluarkan saat masih memegang tugas.** Tugas tidak dihapus dan tidak
dibiarkan tanpa PIC — PIC berpindah ke admin yang melakukan tindakan dan tugas
ditandai `needsDelegation`. Tanda itu hilang begitu PIC diganti ke orang lain.

**9. Admin mengeluarkan dirinya sendiri dari folder tim.** Tugasnya akan
"berpindah" kepada dirinya sendiri — tidak ada yang berubah, tapi
`needsDelegation` tetap menyala dan menghasilkan pekerjaan hantu di papannya.
Karena itu admin tidak dapat mengeluarkan dirinya sendiri; permintaan itu ditolak
`OPERATION_NOT_SUPPORTED`.

**10. Admin terakhir dinonaktifkan.** Bila akun admin terakhir dinonaktifkan,
tidak ada lagi yang bisa membuat akun, mengelola folder tim, atau mengaktifkan
siapa pun kembali — sistem terkunci tanpa jalan masuk. Menonaktifkan admin
terakhir ditolak `OPERATION_NOT_SUPPORTED`.

**11. Tugas terarsip yang PIC-nya dikeluarkan.** Tugas terarsip tidak muncul di
papan mana pun, termasuk "Tugas Saya" milik admin. Perpindahan PIC tetap terjadi
tetapi tidak terlihat sampai tugasnya dikembalikan dari arsip. Karena itu
`reassignedTaskCount` **tidak** menghitung tugas terarsip — supaya angkanya cocok
dengan yang benar-benar terlihat.

**12. Mengembalikan tugas dari arsip yang PIC-nya sudah nonaktif.** Diizinkan.
Tugas kembali ke kolom "Selesai" dengan PIC yang akunnya nonaktif; namanya tetap
ditampilkan. Menolak pengembalian akan mengunci data lama hanya karena orangnya
sudah keluar.

**13. Unggahan melebihi batas.** Ditolak `FILE_TOO_LARGE` **sebelum** berkas
selesai ditulis ke disk. Menerima seluruh berkas lalu menolaknya berarti disk
sudah tersentuh dan jaringan sudah terpakai untuk sesuatu yang pasti gagal.

**14. Nama berkas yang berbahaya.** Nama asli hanya disimpan sebagai metadata dan
tidak pernah dipakai sebagai nama berkas di disk. Ini menutup tabrakan nama dan
nama yang keluar dari direktori (`../../`) sekaligus.

**15. Berkas hilang di disk tapi barisnya masih ada.** Bila berkas fisik hilang —
terhapus manual, atau gagal saat pemulihan cadangan — unduhan menjawab
`NOT_FOUND`, bukan `INTERNAL`. Bagi pengguna, berkas yang tidak ada memang tidak
ada.

**16. Mengunggah ke tugas yang sedang dihapus orang lain.** Unggahan dan
penghapusan tugas dijalankan dalam transaksi. Yang kalah cepat mendapat
`NOT_FOUND`, bukan lampiran yatim yang menempel pada tugas yang sudah tidak ada.

**17. Judul berisi spasi saja.** `"   "` diperlakukan sebagai judul kosong.
Validasi dilakukan setelah pemangkasan spasi, karena judul yang tidak terlihat
sama saja dengan tidak ada judul.

**18. Folder menumpuk tanpa batas.** Folder tidak bisa dihapus dan tidak bisa
diarsipkan, jadi daftarnya hanya bertambah panjang selama aplikasi dipakai. Tidak
ada penanganan di v1 — disebut agar tidak terlihat sebagai kelalaian ketika
daftar folder mulai panjang setelah setahun.

## Risks / Trade-offs

**🔴 Lubang izin di satu rute yang terlewat** → Setiap rute yang menyentuh
folder, tugas, atau lampiran harus melewati fungsi penjaga di Keputusan 3.
Mitigasi: uji otomatis khusus yang mencoba mengakses folder orang lain untuk
**setiap** rute, bukan sekadar untuk beberapa contoh. Ini uji yang paling layak
ditulis lebih dulu.

**🔴 Klien membaca "papan" sebagai kolaborasi waktu-nyata** → Papan tidak
menyegarkan sendiri. Dua orang yang membuka papan yang sama akan melihat versi
berbeda sampai memuat ulang, dan perubahan terakhir yang tersimpan menang tanpa
peringatan. Mitigasi: tunjukkan perilaku ini secara eksplisit saat demo pertama,
jangan tunggu klien menemukannya sendiri.

**Pemakaian disk melewati perkiraan tanpa ada yang sadar** → Angka 50–100 MB per
orang dari klien tidak ditegakkan sistem, jadi tidak ada yang menahan seseorang
mengunggah jauh lebih banyak. Karena tugas dan lampirannya tidak pernah hilang
sendiri (arsip menyimpan, tidak membuang), pemakaian disk hanya naik — dan
gejalanya adalah server kehabisan ruang, bukan pesan galat yang jelas.
Mitigasi: tulis perkiraan kapasitas di README dan serahkan pemantauan disk ke
tim IT klien (jawaban pertanyaan 20). Kalau itu dianggap kurang, kuota per
pengguna adalah pekerjaan tambahan — pertanyaan tersisa nomor 28.

**Beban operasional PostgreSQL** → Aplikasi tidak lagi bisa dijalankan hanya
dengan menyalin berkas. Ada proses basis data yang harus dipasang, dijaga tetap
hidup, dan dicadangkan. Kalau klien tidak punya orang yang merawatnya
(pertanyaan terbuka 20), cadangan yang tidak pernah diuji akan ketahuan justru
saat data sudah hilang. Mitigasi: sediakan `docker-compose` untuk pengembangan,
dan tulis cara memasang serta mencadangkan di `README.md` sebagai bagian serah
terima — bukan sebagai pengetahuan yang hanya ada di kepala pembuatnya.

**🔴 Lampiran di disk lokal berbenturan dengan alasan memilih Postgres** →
Keputusan 8 masih menyimpan berkas di disk server, dan itu sengaja belum diubah
sampai pertanyaan terbuka 15 dijawab. Tapi perlu dicatat terang-terangan: kalau
"pengguna banyak" nanti dijawab dengan menjalankan lebih dari satu instance
aplikasi, basis datanya memang aman dibagi — **berkasnya tidak**. Berkas yang
diunggah ke instance A tidak akan ditemukan saat diunduh lewat instance B, dan
gejalanya berupa unduhan gagal yang acak, bukan galat yang jelas. Mitigasi:
selama masih satu instance, ini tidak menggigit; begitu penskalaan mendatar
dibahas, lampiran harus pindah ke penyimpanan objek (S3/MinIO) di perubahan
tersendiri.

**Penghapusan tugas tetap permanen** → Folder memang tidak bisa dihapus, tapi
**tugas bisa**, dan penghapusannya permanen berikut lampirannya — tanpa tempat
sampah dan tanpa jejak audit. Karena klien memilih arsip untuk tugas selesai,
patut diduga sebagian orang akan memakai "hapus" ketika yang mereka maksud
"arsipkan". Mitigasi: dialog konfirmasi yang menyebut jumlah lampiran yang ikut
terbuang, dan tombol Arsipkan yang lebih menonjol daripada Hapus pada tugas yang
sudah selesai.

**Folder menumpuk tanpa batas** → Konsekuensi langsung dari "folder tidak boleh
dihapus". Tidak ada arsip folder, tidak ada cara menyembunyikan. Daftar folder
hanya akan bertambah panjang selama aplikasi dipakai. Mitigasi: tidak ada di
rilis ini — ini disengaja dan tercatat sebagai pertanyaan tersisa nomor 23.

**Alur delegasi berhenti di admin** → Tugas orang yang keluar berpindah ke admin
dan menunggu didelegasikan. Tidak ada notifikasi (lihat Non-Goals), jadi tidak
ada yang memberi tahu admin bahwa ada pekerjaan menunggu. Kalau admin jarang
membuka "Tugas Saya", tugas warisan bisa mengendap tanpa ada yang mengerjakannya
— dan gejalanya baru muncul saat tenggatnya lewat. Mitigasi: penanda
`needs_delegation` ditampilkan mencolok di papan "Tugas Saya" milik admin, dengan
jumlahnya terlihat sejak halaman pertama setelah masuk.

**Tidak ada notifikasi** → Menugaskan pekerjaan kepada seseorang tidak memberi
tahu orang itu sama sekali. Ini tercatat di Non-Goals proposal, tapi patut
diulang: bagi banyak klien inilah kejutan terbesar saat serah terima.

## Migration Plan

Tidak ada data lama yang perlu dipindahkan — ini kemampuan pertama di repo.
Skema basis data dibuat lewat berkas migrasi berurutan sejak awal, supaya
perubahan skema berikutnya tidak dikerjakan dengan tangan.

Migrasi dijalankan terhadap PostgreSQL memakai `DATABASE_URL`, lewat satu
perintah yang dijalankan sebelum aplikasi dinyalakan — bukan otomatis saat
server start, supaya penerapan skema di lingkungan produksi tetap merupakan
langkah yang disengaja. Untuk pengembangan lokal disediakan `docker-compose`
berisi satu layanan Postgres, agar tidak ada yang perlu memasang basis data
di mesinnya sendiri.

Urutan pembangunan mengikuti ketergantungan izin: akun → folder → tugas → papan
→ lampiran. Setiap tahap bisa dijalankan dan diperlihatkan ke klien sebelum
tahap berikutnya dimulai. Rinciannya di `tasks.md`.

## Open Questions

Pertanyaan yang **mengubah spesifikasi atau lingkup** ada di `proposal.md` dan
harus dijawab klien. Yang tersisa di sini benar-benar bisa ditunda tanpa
mengubah rencana:

- **Urutan kartu di dalam satu kolom** — menurut tenggat, menurut waktu dibuat,
  atau menurut waktu diubah terakhir. Yang sudah ditetapkan: urutannya ditentukan
  **server** dan sama untuk semua orang (`BoardView` dikirim sudah terurut), jadi
  memutuskannya nanti hanya mengubah satu klausa `ORDER BY` — bukan bentuk API
  maupun komponen papan. Bisa diputuskan saat papan sudah bisa dilihat.

*Sudah tidak terbuka:* format identitas (UUID) dan bahasa antarmuka (Indonesia)
kini menjadi keputusan di bagian *Model data*, karena bagian Kontrak API dan
Penanganan Error sudah terlanjur mengandalkan keduanya.
