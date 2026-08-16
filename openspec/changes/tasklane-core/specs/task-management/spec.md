## Purpose

Mengatur siklus hidup tugas — dibuat, diberi penerima dan tenggat, digerakkan
antar status, sampai dihapus — sebagai satu-satunya sumber kebenaran pekerjaan tim.

## ADDED Requirements

### Requirement: Tugas selalu berada di dalam satu folder

Sistem MUST menyimpan setiap tugas di dalam tepat satu folder. Tugas MUST NOT
ada tanpa folder induk. Folder induk sebuah tugas MUST NOT dapat diubah setelah
tugas dibuat — tugas tidak dapat dipindahkan antar folder.

#### Scenario: Membuat tugas di folder yang dapat diakses

- **WHEN** anggota folder membuat tugas dengan judul yang tidak kosong
- **THEN** sistem menyimpan tugas itu di folder tersebut dengan status
  "Belum Dikerjakan"

#### Scenario: Membuat tugas di folder yang tidak dapat diakses

- **WHEN** pengguna membuat tugas di folder yang bukan haknya
- **THEN** sistem menolak dengan galat otorisasi

#### Scenario: Judul kosong

- **WHEN** pengguna membuat tugas tanpa judul
- **THEN** sistem menolak dan menjelaskan bahwa judul wajib diisi

#### Scenario: Memindahkan tugas ke folder lain

- **WHEN** pengguna meminta memindahkan sebuah tugas ke folder yang berbeda
- **THEN** sistem menolak permintaan itu dan tugas tetap di folder asalnya

### Requirement: Isi tugas

Sistem MUST menyimpan judul, deskripsi, PIC, tanggal mulai, tenggat, dan status
untuk setiap tugas. Judul MUST diisi. Deskripsi, PIC, tanggal mulai, dan tenggat
MAY dikosongkan. [ASUMSI pada bagian opsional]

#### Scenario: Tugas tanpa PIC dan tanpa tanggal

- **WHEN** pengguna membuat tugas hanya dengan judul
- **THEN** sistem menyimpannya dengan PIC kosong, tanggal mulai kosong, dan
  tenggat kosong

#### Scenario: Mengubah isi tugas

- **WHEN** anggota folder mengubah judul, deskripsi, PIC, tanggal mulai, atau tenggat
- **THEN** sistem menyimpan perubahan dan mengembalikan tugas dalam bentuk terbarunya

### Requirement: Satu tugas satu PIC

Sistem MUST mengizinkan paling banyak satu PIC (penanggung jawab) per tugas.
PIC MUST merupakan pengguna yang punya akses ke folder tempat tugas itu berada.
PIC MAY diganti ke pengguna lain kapan saja, tetapi tugas MUST NOT punya lebih
dari satu PIC pada satu waktu.

#### Scenario: Menugaskan ke anggota folder

- **WHEN** pengguna menetapkan seorang anggota folder yang sama sebagai PIC
- **THEN** sistem menyimpan PIC tersebut

#### Scenario: Mendelegasikan ke orang lain

- **WHEN** pengguna mengganti PIC sebuah tugas dengan anggota folder yang lain
- **THEN** sistem menyimpan PIC baru itu dan PIC sebelumnya tidak lagi tercatat
  pada tugas tersebut

#### Scenario: Menugaskan ke orang di luar folder

- **WHEN** pengguna menetapkan seseorang yang bukan anggota folder itu sebagai PIC
- **THEN** sistem menolak dan menjelaskan bahwa PIC harus anggota folder

#### Scenario: Mengosongkan PIC

- **WHEN** pengguna menghapus PIC dari sebuah tugas
- **THEN** sistem menyimpan tugas itu tanpa PIC

### Requirement: Tanggal mulai dan tenggat sampai ke jam

Sistem MUST menyimpan tanggal mulai dan tenggat sebagai titik waktu lengkap
dengan jam dan menit, bukan tanggal kalender saja. Waktu MUST disimpan dalam UTC
dan MUST ditampilkan dalam zona waktu WIB (Asia/Jakarta). Bila keduanya diisi,
tanggal mulai MUST NOT lebih akhir dari tenggat.
[ASUMSI pada zona waktu tunggal — lihat pertanyaan tersisa nomor 26 di proposal]

#### Scenario: Menetapkan tenggat berjam

- **WHEN** pengguna menetapkan tenggat pada tanggal dan jam tertentu
- **THEN** sistem menyimpan titik waktu itu dan menampilkannya beserta jamnya
  pada kartu tugas

#### Scenario: Menetapkan tanggal mulai

- **WHEN** pengguna menetapkan tanggal mulai sebuah tugas
- **THEN** sistem menyimpannya dan menampilkannya pada rincian tugas

#### Scenario: Tanggal mulai melewati tenggat

- **WHEN** pengguna menetapkan tanggal mulai yang lebih akhir dari tenggat tugas itu
- **THEN** sistem menolak permintaan dan tugas tidak berubah

#### Scenario: Waktu tidak valid

- **WHEN** pengguna mengirim tanggal mulai atau tenggat yang bukan titik waktu sah
- **THEN** sistem menolak permintaan dan tugas tidak berubah

### Requirement: Tiga status tetap

Sistem MUST mengenali tepat tiga status: "Belum Dikerjakan", "Sedang Dikerjakan",
dan "Selesai". Status MUST NOT ditambah, dihapus, atau diganti namanya oleh
pengguna — daftar status ditetapkan di kode dan hanya berubah lewat rilis baru.
Perpindahan antar status MAY dilakukan ke segala arah, termasuk mundur.
[ASUMSI pada bagian perpindahan bebas — klien tidak pernah menyebut aturan alur kerja]

#### Scenario: Memindahkan tugas maju

- **WHEN** pengguna memindahkan tugas dari "Belum Dikerjakan" ke "Sedang Dikerjakan"
- **THEN** sistem menyimpan status baru itu

#### Scenario: Memindahkan tugas mundur

- **WHEN** pengguna memindahkan tugas dari "Selesai" kembali ke "Sedang Dikerjakan"
- **THEN** sistem menerima perpindahan itu tanpa syarat tambahan

#### Scenario: Status di luar daftar

- **WHEN** permintaan membawa nilai status yang bukan salah satu dari ketiganya
- **THEN** sistem menolak permintaan tersebut

### Requirement: Tenggat lewat hanya mengubah tampilan

Sistem MUST menandai tugas yang tenggatnya sudah lewat dan belum berstatus
"Selesai" sebagai terlambat, dan penandaan itu MUST berupa perbedaan visual saja.
Sistem MUST NOT mengubah status tugas, memindahkan tugas, atau mengirim
pemberitahuan apa pun karena tenggat lewat.

#### Scenario: Tenggat sudah lewat dan tugas belum selesai

- **WHEN** waktu sekarang melewati tenggat sebuah tugas yang masih
  "Belum Dikerjakan" atau "Sedang Dikerjakan"
- **THEN** sistem menandainya terlambat dan statusnya tetap seperti semula

#### Scenario: Tenggat lewat pada hari yang sama

- **WHEN** tenggat sebuah tugas jatuh pukul 10:00 dan waktu sekarang pukul 11:00
  di hari yang sama
- **THEN** sistem sudah menandainya terlambat, tanpa menunggu pergantian hari

#### Scenario: Tenggat sudah lewat tapi tugas selesai

- **WHEN** tugas berstatus "Selesai" dan tenggatnya sudah lewat
- **THEN** sistem tidak menandainya terlambat

### Requirement: Mengarsipkan tugas yang selesai

Sistem MUST menyediakan tindakan "Arsipkan" bagi anggota folder untuk memindahkan
tugas berstatus "Selesai" ke arsip. Pengarsipan MUST dilakukan atas perintah
pengguna — sistem MUST NOT mengarsipkan tugas secara otomatis, baik seketika saat
status menjadi "Selesai" maupun setelah jangka waktu tertentu. Tugas yang
diarsipkan MUST tetap tersimpan utuh beserta lampirannya dan MUST dapat
dikembalikan ke papan. Tugas yang belum berstatus "Selesai" MUST NOT dapat
diarsipkan.
[ASUMSI pada siapa yang berhak — lihat pertanyaan tersisa nomor 24 di proposal]

#### Scenario: Mengarsipkan tugas selesai

- **WHEN** anggota folder mengarsipkan tugas yang berstatus "Selesai"
- **THEN** sistem menandai tugas itu terarsip dan tugas tersebut tidak lagi
  muncul di papan, tetapi datanya dan lampirannya tetap ada

#### Scenario: Mengarsipkan tugas yang belum selesai

- **WHEN** anggota folder mengarsipkan tugas yang berstatus "Belum Dikerjakan"
  atau "Sedang Dikerjakan"
- **THEN** sistem menolak dan menjelaskan bahwa hanya tugas selesai yang dapat
  diarsipkan

#### Scenario: Mengembalikan tugas dari arsip

- **WHEN** anggota folder mengembalikan sebuah tugas dari arsip
- **THEN** tugas itu muncul kembali di papan pada kolom "Selesai" dengan isi yang
  sama seperti sebelum diarsipkan

#### Scenario: Arsip mengikuti izin folder

- **WHEN** pengguna yang bukan anggota folder meminta isi arsip folder tersebut
- **THEN** sistem menolak dengan galat otorisasi, sama seperti pada papan

### Requirement: Menghapus tugas

Sistem MUST mengizinkan anggota folder menghapus tugas di folder tersebut, dan
MUST meminta konfirmasi lebih dahulu. Penghapusan bersifat permanen dan ikut
menghapus lampirannya. [ASUMSI]

#### Scenario: Menghapus tugas

- **WHEN** anggota folder menghapus sebuah tugas dan mengonfirmasinya
- **THEN** sistem menghapus tugas beserta lampirannya secara permanen
