## Purpose

Menyajikan pekerjaan sebagai papan Kanban tiga kolom, baik per folder maupun
sebagai satu papan pribadi berisi semua tugas yang ditujukan ke pengguna.

## ADDED Requirements

### Requirement: Papan folder berkolom status

Sistem MUST menampilkan isi setiap folder sebagai papan dengan tiga kolom yang
urutannya tetap: "Belum Dikerjakan", "Sedang Dikerjakan", "Selesai". Setiap tugas
MUST muncul di kolom yang sesuai dengan statusnya. Tugas yang sudah diarsipkan
MUST NOT muncul di papan.

#### Scenario: Membuka papan folder

- **WHEN** pengguna membuka folder yang dapat ia akses
- **THEN** sistem menampilkan tiga kolom berurutan dengan tugas terkelompok
  menurut statusnya, tanpa tugas yang sudah diarsipkan

#### Scenario: Folder kosong

- **WHEN** folder belum berisi tugas apa pun
- **THEN** sistem menampilkan tiga kolom kosong beserta ajakan membuat tugas pertama

### Requirement: Kartu tugas menampilkan informasi inti

Setiap kartu di papan MUST menampilkan judul tugas, PIC, dan tenggat bila ada.
Tenggat MUST ditampilkan lengkap dengan jamnya. Kartu tugas yang terlambat MUST
dibedakan secara visual, dan perbedaan visual itu MUST menjadi satu-satunya
akibat dari tenggat yang lewat.

#### Scenario: Kartu dengan PIC dan tenggat

- **WHEN** sebuah tugas punya PIC dan tenggat
- **THEN** kartunya menampilkan nama PIC serta tanggal dan jam tenggatnya

#### Scenario: Kartu terlambat

- **WHEN** sebuah tugas ditandai terlambat
- **THEN** kartunya diberi penanda visual yang membedakannya dari kartu lain,
  sementara posisi dan statusnya tidak berubah

#### Scenario: Kartu tanpa PIC

- **WHEN** sebuah tugas belum punya PIC
- **THEN** kartunya menampilkan penanda "belum ditugaskan"

### Requirement: Memindahkan kartu dengan seret-lepas

Sistem MUST mengizinkan pengguna memindahkan kartu antar kolom dengan seret-lepas,
dan MUST menyimpan status barunya. Bila penyimpanan gagal, kartu MUST kembali ke
kolom asalnya.

#### Scenario: Seret kartu ke kolom lain

- **WHEN** pengguna menyeret kartu dari satu kolom ke kolom lain dan melepasnya
- **THEN** sistem menyimpan status baru dan kartu tetap di kolom tujuan

#### Scenario: Penyimpanan gagal

- **WHEN** penyimpanan status baru gagal
- **THEN** kartu kembali ke kolom asal dan sistem menampilkan pesan galat

### Requirement: Arsip dapat dibuka terpisah dari papan

Sistem MUST menyediakan tampilan arsip per folder yang berisi tugas-tugas yang
sudah diarsipkan, terpisah dari papan. Dari tampilan itu pengguna MUST dapat
mengembalikan tugas ke papan. Akses ke arsip MUST tunduk pada aturan izin folder
yang sama dengan papan.

#### Scenario: Membuka arsip folder

- **WHEN** anggota folder membuka arsip folder tersebut
- **THEN** sistem menampilkan daftar tugas yang sudah diarsipkan beserta tanggal
  pengarsipannya

#### Scenario: Mengembalikan tugas dari arsip ke papan

- **WHEN** anggota folder mengembalikan sebuah tugas dari arsip
- **THEN** tugas itu hilang dari arsip dan muncul kembali di kolom "Selesai" pada
  papan folder tersebut

#### Scenario: Arsip kosong

- **WHEN** belum ada satu pun tugas yang diarsipkan di folder itu
- **THEN** sistem menampilkan arsip kosong dengan keterangan yang jelas

### Requirement: Papan "Tugas Saya"

Sistem MUST menyediakan papan yang menampilkan seluruh tugas yang PIC-nya adalah
pengguna yang sedang masuk, dari semua folder yang dapat ia akses — folder tim
maupun folder pribadi. Papan ini MUST memakai tiga kolom yang sama, MUST NOT
menampilkan tugas yang sudah diarsipkan, dan setiap kartu MUST menunjukkan folder
asalnya.

#### Scenario: Membuka Tugas Saya

- **WHEN** pengguna membuka papan "Tugas Saya"
- **THEN** sistem menampilkan hanya tugas yang PIC-nya adalah dirinya dan belum
  diarsipkan, dari seluruh folder yang dapat ia akses, lengkap dengan nama folder
  di tiap kartu

#### Scenario: Tugas di folder yang tidak lagi dapat diakses

- **WHEN** pengguna dikeluarkan dari sebuah folder tim
- **THEN** tugas dari folder itu tidak lagi muncul di papan "Tugas Saya" miliknya

#### Scenario: Memindahkan kartu dari Tugas Saya

- **WHEN** pengguna memindahkan kartu antar kolom di papan "Tugas Saya"
- **THEN** perubahan status tersimpan dan terlihat juga di papan folder asalnya

#### Scenario: Tidak ada tugas untuk pengguna

- **WHEN** tidak ada satu pun tugas yang PIC-nya pengguna tersebut
- **THEN** sistem menampilkan papan kosong dengan keterangan yang jelas

#### Scenario: Tugas warisan orang yang keluar

- **WHEN** tugas berpindah kepada admin karena pemilik sebelumnya dikeluarkan
  dari folder
- **THEN** tugas itu muncul di papan "Tugas Saya" milik admin sampai admin
  mendelegasikannya ke orang lain

### Requirement: Papan tidak menyegarkan sendiri

Papan MUST menampilkan data sebagaimana keadaannya saat halaman dimuat. Sistem
MUST NOT menyegarkan papan secara otomatis ketika pengguna lain mengubah tugas.
[ASUMSI]

#### Scenario: Rekan memindahkan kartu

- **WHEN** pengguna lain memindahkan kartu sementara papan sedang terbuka
- **THEN** perubahan itu baru terlihat setelah pengguna memuat ulang papan
