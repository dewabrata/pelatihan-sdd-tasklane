# Spesifikasi: tasklane v1

Acceptance criteria ditulis dengan pola EARS. Satu klaim, satu kalimat,
supaya bisa langsung diturunkan jadi satu test.

---

## US-1 — Task di folder pribadi

> Sebagai anggota tim, saya ingin membuat task di folder pribadi saya,
> supaya pekerjaan saya sendiri tercatat.

### ADDED Requirements

- Sistem HARUS menyediakan satu folder pribadi untuk setiap pengguna.
- KETIKA pengguna membuat task di folder pribadi, sistem HARUS menyimpan task
  tersebut dan menampilkannya di papan pengguna itu.
- SELAMA sebuah task berada di folder pribadi, sistem HARUS menolak permintaan
  baca dari pengguna lain.
- JIKA judul task kosong, MAKA sistem HARUS menolak dan menampilkan pesan
  kesalahan.

---

## US-2 — Task di folder bersama

> Sebagai anggota tim, saya ingin membuat task di folder bersama, supaya
> seluruh tim bisa melihatnya.

### ADDED Requirements

- Sistem HARUS menyediakan minimal satu folder bersama yang dapat diakses
  seluruh anggota tim.
- KETIKA pengguna membuat task di folder bersama, sistem HARUS menampilkan task
  tersebut kepada seluruh anggota tim.
- Sistem HARUS memperbolehkan setiap anggota tim mengubah task di folder
  bersama.
- KETIKA pengguna memindahkan task antar folder, sistem HARUS mempertahankan
  seluruh isi task selain folder asalnya.

---

## US-3 — Penugasan dan deadline

> Sebagai anggota tim, saya ingin menugaskan task ke orang lain beserta
> deadline-nya, supaya jelas siapa mengerjakan apa dan kapan.

### ADDED Requirements

- KETIKA pengguna menugaskan task ke anggota tim, sistem HARUS menyimpan
  assignee dan menampilkannya di kartu task.
- Sistem HARUS memperbolehkan task tanpa assignee.
- JIKA assignee yang dipilih bukan anggota tim, MAKA sistem HARUS menolak dan
  menampilkan pesan kesalahan.
- KETIKA pengguna menetapkan deadline, sistem HARUS menyimpan tanggal tersebut
  dan menampilkannya di kartu task.
- JIKA deadline lebih awal dari hari ini, MAKA sistem HARUS menolak.
- Sistem HARUS memperbolehkan deadline dikosongkan.
- KETIKA deadline terlampaui dan status belum selesai, sistem HARUS menandai
  kartu task sebagai terlambat.

---

## US-4 — Status task

> Sebagai anggota tim, saya ingin mengubah status task, supaya kemajuan
> pekerjaan terlihat tanpa perlu ditanya.

### ADDED Requirements

- Sistem HARUS menyediakan tepat tiga status: belum dikerjakan, sedang
  dikerjakan, dan selesai.
- KETIKA pengguna mengubah status task, sistem HARUS menyimpan status baru dan
  memindahkan kartu ke kolom yang sesuai.
- JIKA status yang dikirim bukan salah satu dari tiga status yang tersedia,
  MAKA sistem HARUS menolak.
- KETIKA task berpindah status, sistem HARUS memperbarui waktu perubahan
  terakhir.

---

## US-5 — Papan Kanban

> Sebagai anggota tim, saya ingin melihat seluruh task dalam bentuk papan
> berkolom, supaya kondisi pekerjaan terbaca sekali lihat.

### ADDED Requirements

- Sistem HARUS menampilkan task dalam tiga kolom yang mewakili tiga status.
- Setiap kartu task HARUS menampilkan judul, assignee, dan deadline.
- SELAMA sebuah kolom tidak memiliki task, sistem HARUS tetap menampilkan
  kolom tersebut dalam keadaan kosong.
- KETIKA pengguna membuka papan, sistem HARUS menampilkan task dari folder yang
  sedang dipilih saja.
