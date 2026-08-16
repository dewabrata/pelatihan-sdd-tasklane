# Tasks — TaskLane Core

> **Sebelum mulai:** klien sudah menjawab sembilan belas dari dua puluh
> pertanyaan terbuka, jadi tidak ada kelompok yang tertahan menunggu jawaban.
> Yang tersisa hanya pertanyaan turunan di bagian *Pertanyaan Terbuka yang
> Tersisa* di `proposal.md` — semuanya sudah diisi asumsi dan tidak menghalangi
> pekerjaan. Urutan di bawah mengikuti rantai izin di `design.md`: tidak ada yang
> bisa diuji dengan benar sebelum lapisan di bawahnya berdiri.

## 1. Fondasi — tipe bersama dan penyimpanan

> Penyimpanan adalah **PostgreSQL**, bukan SQLite. Klien menjawab bahwa
> penggunanya banyak, dan itu membatalkan dasar pemilihan SQLite. Alasan
> lengkapnya di `design.md` Keputusan 1.

- [x] 1.1 Definisikan tipe domain di `packages/shared/src/index.ts`: `Role`,
      `User`, `FolderKind`, `Folder`, `TaskStatus`, `Task`, `Attachment`.
      Tipe domain hanya boleh ada di berkas ini — jangan disalin ke `api`/`web`.
- [x] 1.2 Definisikan bentuk permintaan dan respons API di `packages/shared`
      sehingga `api` dan `web` memakai kontrak yang sama — termasuk tipe tampilan
      `TaskCard`, `UserSummary`, `BoardView`, dan `TaskDetail`.
- [x] 1.2b Definisikan `ApiError`, `ApiErrorCode`, dan `FieldError` di
      `packages/shared` sesuai bagian *Penanganan error* di `design.md`.
      `ApiErrorCode` adalah union tertutup — web bercabang atasnya, jadi kode di
      luar daftar tidak boleh pernah dikirim.
- [x] 1.2c Buat satu penangan galat terpusat di `packages/api` yang mengubah
      setiap kegagalan menjadi bentuk `ApiError`, lengkap dengan `requestId`.
      Rute tidak pernah menyusun bentuk galatnya sendiri.
- [x] 1.3 Tambahkan dependensi ke `packages/api`: `pg` (driver PostgreSQL),
      `bcrypt`, pustaka token, dan penangan unggahan berkas. **Bukan**
      `better-sqlite3` — lihat `design.md` Keputusan 1.
- [x] 1.4 Sediakan `docker-compose.yml` berisi satu layanan PostgreSQL untuk
      pengembangan lokal, supaya tidak ada yang perlu memasang basis data di
      mesinnya sendiri.
- [x] 1.5 Buat modul koneksi: satu connection pool bersama yang membaca
      `DATABASE_URL` dari variabel lingkungan. Kredensial tidak pernah masuk ke
      repo; sediakan `.env.example` dan pastikan `.env` ada di `.gitignore`.
- [x] 1.6 Buat berkas migrasi skema awal untuk PostgreSQL: `users`, `folders`,
      `folder_members`, `tasks`, `attachments` — mengikuti diagram relasi di
      `design.md`. Yang mudah terlewat:
      - `tasks.start_at` dan `tasks.due_at` bertipe `timestamptz` (bukan `date`),
        `tasks.archived_at` dan `tasks.needs_delegation` untuk arsip dan delegasi;
      - `users.deactivated_at` — akun dinonaktifkan, tidak pernah dihapus;
      - `attachments.task_id` dan `attachments.folder_id` keduanya nullable dengan
        `CHECK` bahwa tepat satu terisi;
      - `CHECK` untuk `tasks.status` dan `folders.kind`;
      - indeks pada `tasks.pic_id`, `tasks.folder_id`, dan `tasks.archived_at` —
        tiga kolom yang dipakai papan, arsip, dan "Tugas Saya".
- [x] 1.7 Buat perintah menjalankan migrasi yang dipanggil secara terpisah,
      **bukan** otomatis saat server start.
- [x] 1.8 Buat lapisan repositori di `packages/api/src/repo/` sebagai satu-satunya
      tempat SQL ditulis. Rute tidak pernah menulis SQL sendiri. Parameter memakai
      penomoran Postgres (`$1`, `$2`) dan nilai tidak pernah dirangkai ke dalam
      string kueri.
- [x] 1.9 Sediakan pembantu transaksi untuk operasi yang menulis lebih dari satu
      tabel (mis. mengeluarkan anggota lalu memindahkan PIC seluruh tugasnya,
      atau menghapus tugas beserta lampirannya).
- [x] 1.10 Verifikasi `npm run build` dan `npm run lint` lolos di ketiga paket.

## 2. Akun, sesi, dan peran

- [x] 2.1 Implementasikan hashing kata sandi dengan bcrypt beserta uji bahwa kata
      sandi tidak pernah tersimpan sebagai teks biasa.
- [x] 2.2 Buat endpoint masuk yang mengembalikan token 12 jam berisi `userId` dan
      `role`. Kredensial salah harus memberi pesan galat yang sama, baik email
      terdaftar maupun tidak.
- [x] 2.3 Buat middleware autentikasi: token hilang atau kedaluwarsa → 401.
- [x] 2.4 Buat endpoint pembuatan akun khusus admin, termasuk penolakan email
      ganda dan kata sandi kurang dari 8 karakter.
- [x] 2.5 Buat penjaga peran untuk operasi khusus admin, membaca peran dari basis
      data (bukan dari token) untuk operasi sensitif.
- [x] 2.6 Tulis uji untuk semua skenario di `specs/user-auth/spec.md`.
- [x] 2.7 Buat halaman masuk di `packages/web`, simpan token, dan arahkan kembali
      ke halaman masuk saat menerima 401.
- [x] 2.8 Sediakan cara membuat akun admin pertama (perintah seed) — tanpa ini
      sistem tidak bisa dipakai sama sekali.
- [x] 2.9 Endpoint menonaktifkan akun (khusus admin): akun nonaktif ditolak saat
      masuk, tokennya ditolak pada permintaan berikutnya, dan namanya tetap bisa
      ditampilkan pada data lama. Akun tidak pernah dihapus.
- [x] 2.10 Tolak penetapan PIC ke akun yang sudah dinonaktifkan.
- [x] 2.11 Tolak penonaktifan akun admin aktif terakhir
      (`OPERATION_NOT_SUPPORTED`). Tanpa ini sistem bisa terkunci tanpa jalan
      masuk sama sekali, dan tidak ada cara memulihkannya dari dalam aplikasi.
- [x] 2.12 Baca status nonaktif dari basis data pada setiap permintaan, bukan
      dari token — supaya penonaktifan berlaku seketika, bukan setelah 12 jam.

## 3. Folder dan lapisan izin

- [x] 3.1 🔴 Implementasikan fungsi penjaga akses folder sesuai bagan di
      `design.md` Keputusan 3: 401 → 404 → 403, dan admin **tidak** mendapat
      jalan pintas ke folder pribadi orang lain.
- [x] 3.2 Endpoint buat folder pribadi (siapa pun) dan folder tim (khusus admin).
- [x] 3.3 Endpoint daftar folder — hanya folder tim tempat pengguna menjadi
      anggota, ditambah folder pribadinya sendiri.
- [x] 3.4 Endpoint kelola keanggotaan folder tim (khusus admin), termasuk
      mengeluarkan anggota.
- [x] 3.5 Saat anggota dikeluarkan (atau akunnya dinonaktifkan), pindahkan
      `pic_id` tugas-tugasnya di folder itu ke **admin yang melakukan tindakan**
      dan tandai `needs_delegation`. Tugas tidak dihapus dan tidak dibiarkan
      tanpa PIC. Lihat `design.md` Keputusan 15.
- [x] 3.6 Bersihkan tanda `needs_delegation` begitu PIC diganti ke orang lain.
- [x] 3.6b Tolak admin yang mengeluarkan dirinya sendiri dari folder tim
      (`OPERATION_NOT_SUPPORTED`) — tanpa ini tugasnya "berpindah" ke dirinya
      sendiri dan menyalakan `needs_delegation` tanpa sebab.
- [x] 3.6c 🔴 Folder pribadi milik orang lain dijawab **tidak ditemukan**, bukan
      galat otorisasi. Tulis uji bahwa folder pribadi yang ada dan pengenal yang
      sama sekali tidak ada menghasilkan jawaban yang tidak dapat dibedakan.
- [x] 3.7 Pastikan **tidak ada** rute hapus folder di seluruh API — folder tidak
      bisa dihapus. Tulis uji yang memastikan permintaan penghapusan folder
      ditolak, termasuk bila datang dari admin.
- [x] 3.8 🔴 Tulis uji izin untuk **setiap** rute folder: pengguna bukan anggota
      ditolak, admin ditolak pada folder pribadi orang lain. Ini uji paling
      penting di seluruh perubahan.
- [x] 3.9 Halaman daftar folder di `packages/web`, dengan pemisahan folder tim dan
      folder pribadi. Tanpa tindakan hapus folder di mana pun di antarmuka.

## 4. Tugas

- [x] 4.1 Endpoint buat tugas — judul wajib, status awal "Belum Dikerjakan",
      PIC, tanggal mulai, dan tenggat opsional.
- [x] 4.2 Terapkan aturan PIC: paling banyak satu orang pada satu waktu, harus
      anggota folder tersebut, dan boleh diganti (delegasi) kapan saja.
- [x] 4.3 Endpoint ubah tugas untuk judul, deskripsi, PIC, tanggal mulai, dan
      tenggat, termasuk mengosongkan ketiganya. Rute ini **tidak** menerima
      `folder_id` — tugas tidak bisa pindah folder.
- [x] 4.4 Tulis uji bahwa permintaan memindahkan tugas ke folder lain ditolak,
      termasuk bila dikirim langsung ke API.
- [x] 4.5 Tangani waktu: simpan `start_at`/`due_at` sebagai UTC, tampilkan sebagai
      WIB, dan tolak bila tanggal mulai lebih akhir dari tenggat.
- [x] 4.6 Endpoint ubah status dengan validasi terhadap tiga nilai yang sah;
      perpindahan bebas ke segala arah.
- [x] 4.7 Endpoint arsipkan tugas: hanya untuk status "Selesai", mengisi
      `archived_at`. Tolak pengarsipan tugas yang belum selesai.
- [x] 4.8 Endpoint kembalikan tugas dari arsip: mengosongkan `archived_at`,
      tugas muncul lagi di kolom "Selesai".
- [x] 4.9 Endpoint hapus tugas beserta lampirannya.
- [x] 4.10 Hitung penanda terlambat dari perbandingan **titik waktu**, bukan
      tanggal: tenggat sudah lewat **dan** status bukan "Selesai". Status tidak
      pernah berubah otomatis dan tidak ada pemberitahuan apa pun.
- [x] 4.11 Jalankan penjaga akses folder di setiap rute tugas dan arsip — tanpa
      pengecualian.
- [x] 4.12 Tulis uji untuk semua skenario di `specs/task-management/spec.md`,
      termasuk penolakan waktu tidak sah, tanggal mulai melewati tenggat, status
      di luar daftar, dan pengarsipan tugas yang belum selesai.

## 5. Papan

- [x] 5.1 Endpoint isi papan folder: seluruh tugas folder **yang belum diarsipkan**
      beserta data PIC dan penanda terlambat, dalam satu permintaan.
- [x] 5.2 Endpoint papan "Tugas Saya": satu kueri atas tugas dengan
      `pic_id = pengguna` dan `archived_at IS NULL` yang folder-nya dapat ia
      akses, menyertakan nama folder di tiap tugas.
- [x] 5.3 Endpoint daftar arsip per folder, melewati penjaga izin yang sama
      dengan papan.
- [x] 5.4 Uji bahwa tugas dari folder yang aksesnya dicabut langsung hilang dari
      "Tugas Saya", dan bahwa tugas terarsip tidak pernah muncul di papan.
- [x] 5.4b Buat `styles/tokens.css` berisi token warna, huruf, jarak, dan sudut
      sesuai *Standar visual* di `design.md` (acuan desain Stitch). Nilai mentah
      hanya boleh ditulis di berkas ini; komponen memakai tokennya.
- [x] 5.5 Komponen papan tiga kolom dengan urutan kolom tetap, memakai anatomi
      kolom dari standar visual: wadah `rounded-xl`, kepala berisi nama kolom dan
      penghitung kartu, tindakan "Tambah Tugas" di kaki kolom.
- [x] 5.6 Komponen kartu tugas: judul, PIC (atau "belum ditugaskan"), tenggat
      **beserta jam**, dan penanda visual terlambat — garis kiri 4px berwarna
      `error` **dan** ikon, bukan warna saja. Tanpa penanda prioritas, tanpa
      penghitung waktu, tanpa kode tugas; semuanya ada di desain acuan tapi di
      luar lingkup v1.
- [x] 5.6b Rangka halaman sesuai standar visual: sidebar 256px berisi navigasi
      dan tombol "Buat Tugas", header berisi judul halaman dan tindakannya.
      Tanpa pencarian global, tanpa lonceng notifikasi, tanpa menu analytics.
- [x] 5.7 Tombol "Arsipkan" pada kartu berstatus Selesai — dibuat lebih menonjol
      daripada tombol hapus, supaya orang tidak menghapus saat maksudnya
      mengarsipkan.
- [x] 5.8 Halaman arsip per folder, dengan tindakan mengembalikan tugas ke papan.
- [x] 5.9 Seret-lepas antar kolom memakai HTML Drag and Drop bawaan browser.
- [x] 5.10 Terapkan perpindahan secara optimistis, lalu kembalikan kartu ke kolom
      asal dan tampilkan galat bila penyimpanan gagal.
- [x] 5.11 Tampilan kosong untuk folder tanpa tugas, arsip kosong, dan
      "Tugas Saya" yang kosong.
- [x] 5.12 Halaman "Tugas Saya" yang menampilkan nama folder asal di tiap kartu.
- [x] 5.13 Tandai mencolok tugas ber-`needs_delegation` di papan "Tugas Saya"
      milik admin, dengan jumlahnya terlihat sejak halaman pertama setelah masuk.
      Tanpa ini, tugas warisan orang yang keluar akan mengendap tanpa ada yang
      tahu — tidak ada notifikasi di rilis ini.

## 6. Lampiran berkas

> Pertanyaan nomor 15 sudah dijawab: 50–100 MB per orang, disimpan di server
> sendiri. Kelompok ini tidak lagi menunggu jawaban klien, tapi tetap ditaruh
> paling akhir karena bergantung pada lapisan izin di kelompok 3.

- [x] 6.1 Siapkan penanganan unggahan dengan batas 10 MB yang ditegakkan
      **sebelum** berkas ditulis ke disk.
- [x] 6.2 Simpan berkas ke `uploads/` dengan nama acak; simpan nama asli hanya
      sebagai metadata di basis data.
- [x] 6.3 Endpoint unggah lampiran ke sebuah **tugas**, melewati penjaga akses folder.
- [x] 6.4 Endpoint unggah lampiran langsung ke sebuah **folder**, melewati penjaga
      akses folder yang sama.
- [x] 6.5 Endpoint daftar lampiran tugas dan daftar lampiran folder: nama berkas,
      ukuran, pengunggah, waktu unggah.
- [x] 6.6 🔴 Satu endpoint unduh yang melayani kedua jenis lampiran dan memeriksa
      izin lebih dulu — menemukan folder induknya (langsung atau lewat tugas) lalu
      memanggil penjaga yang sama. **Jangan** menyajikan `uploads/` sebagai
      direktori statis; itu membuat tautan bisa ditebak.
- [x] 6.7 Endpoint hapus lampiran yang benar-benar membuang berkas dari disk,
      berlaku untuk lampiran tugas maupun lampiran folder.
- [x] 6.8 Pastikan menghapus tugas ikut membuang berkas fisik lampirannya, bukan
      cuma barisnya di basis data. (Folder tidak bisa dihapus, jadi tidak ada
      jalur berantai dari sisi folder.)
- [x] 6.9 Uji bahwa mengarsipkan tugas **tidak** membuang lampirannya dan berkasnya
      tetap bisa diunduh dari arsip.
- [x] 6.10 Uji bahwa pengguna bukan anggota folder tidak bisa mengunduh lampiran
      meski tahu tautannya — untuk kedua jenis lampiran.
- [x] 6.11 Antarmuka unggah, daftar, unduh, dan hapus lampiran, baik pada detail
      tugas maupun pada halaman folder.
- [x] 6.12 Tambahkan `uploads/` ke `.gitignore`.
- [x] 6.13 Catat kebutuhan kapasitas disk di README berdasarkan angka klien
      (50–100 MB × jumlah pengguna). Angka ini tidak ditegakkan sebagai kuota —
      tulis itu terang-terangan supaya tim IT tahu harus memantau disk sendiri.

## 7. Penutup

- [x] 7.1 Jalankan `npm run lint` dan `npm test` sampai bersih.
- [x] 7.2 Telusuri ulang setiap rute dan pastikan tidak ada satu pun yang lolos
      tanpa pemeriksaan izin — dibandingkan langsung dengan daftar rute, bukan
      dari ingatan.
- [x] 7.2b Telusuri setiap rute dan pastikan **semua** kegagalannya mengembalikan
      bentuk `ApiError` yang sama. Satu endpoint yang mengembalikan bentuk lain
      adalah cacat, bukan gaya berbeda — dan web hanya punya satu penerjemah galat.
- [x] 7.3 Perbarui `README.md`: cara menyalakan PostgreSQL (docker-compose untuk
      lokal), mengisi `DATABASE_URL`, menjalankan migrasi, dan membuat admin
      pertama.
- [x] 7.4 Tulis catatan serah terima soal basis data: cara mencadangkan dan cara
      memulihkan dari cadangan. Cadangan yang tidak pernah diuji baru ketahuan
      gagal saat datanya sudah hilang.
- [x] 7.5 Siapkan demo yang secara eksplisit menunjukkan empat hal yang mungkin
      mengejutkan klien: papan tidak menyegarkan sendiri; tidak ada notifikasi
      apa pun — termasuk saat tugas warisan berpindah ke admin; penghapusan tugas
      bersifat permanen sementara pengarsipan tidak; dan folder tidak bisa
      dihapus sehingga daftarnya hanya akan bertambah panjang.
