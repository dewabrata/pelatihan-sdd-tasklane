## Purpose

Memastikan hanya orang yang berhak yang bisa masuk ke TaskLane, dan membedakan
apa yang boleh dilakukan admin dari apa yang boleh dilakukan anggota biasa.

## ADDED Requirements

### Requirement: Akun dibuat oleh admin

Sistem MUST membatasi pembuatan akun hanya kepada pengguna berperan admin.
Sistem MUST NOT menyediakan pendaftaran mandiri.

#### Scenario: Admin membuat akun anggota

- **WHEN** admin mengirim permintaan pembuatan akun berisi email, nama, dan peran
- **THEN** sistem membuat akun tersebut dan mengembalikan data akun tanpa kata sandi

#### Scenario: Anggota mencoba membuat akun

- **WHEN** pengguna berperan anggota mengirim permintaan pembuatan akun
- **THEN** sistem menolak dengan galat otorisasi dan tidak membuat akun apa pun

#### Scenario: Email sudah dipakai

- **WHEN** admin membuat akun dengan email yang sudah terdaftar
- **THEN** sistem menolak permintaan dan menjelaskan bahwa email sudah dipakai

### Requirement: Masuk dengan email dan kata sandi

Sistem MUST mengautentikasi pengguna dengan email dan kata sandi, dan
mengembalikan token sesi bila kredensial benar. Kata sandi MUST NOT disimpan
dalam bentuk teks biasa.

#### Scenario: Kredensial benar

- **WHEN** pengguna mengirim email dan kata sandi yang cocok
- **THEN** sistem mengembalikan token sesi beserta identitas dan peran pengguna

#### Scenario: Kredensial salah

- **WHEN** pengguna mengirim email atau kata sandi yang tidak cocok
- **THEN** sistem menolak dengan pesan galat yang sama untuk kedua kasus, tanpa
  mengungkap apakah email tersebut terdaftar

#### Scenario: Kata sandi terlalu pendek saat akun dibuat

- **WHEN** kata sandi yang diberikan kurang dari 8 karakter
- **THEN** sistem menolak dan menjelaskan syarat panjang minimum [ASUMSI]

### Requirement: Sesi kedaluwarsa

Sistem MUST menolak token sesi yang sudah melewati masa berlakunya. Masa
berlaku token adalah 12 jam sejak diterbitkan. [ASUMSI]

#### Scenario: Token masih berlaku

- **WHEN** permintaan datang membawa token yang belum kedaluwarsa
- **THEN** sistem memprosesnya sebagai pengguna pemilik token

#### Scenario: Token kedaluwarsa

- **WHEN** permintaan datang membawa token yang sudah lewat masa berlakunya
- **THEN** sistem menolak dengan galat autentikasi dan antarmuka mengarahkan
  pengguna kembali ke halaman masuk

#### Scenario: Tanpa token

- **WHEN** permintaan ke sumber daya terlindungi datang tanpa token
- **THEN** sistem menolak dengan galat autentikasi

### Requirement: Peran menentukan wewenang

Sistem MUST mengenali dua peran: `admin` dan `anggota`. Admin MUST dapat
mengelola akun dan folder tim. Anggota MUST dapat mengelola tugas di folder
yang dapat ia akses, dan MUST NOT mengelola akun atau keanggotaan folder.

#### Scenario: Admin mengelola keanggotaan folder

- **WHEN** admin menambahkan seorang anggota ke sebuah folder tim
- **THEN** sistem menyimpan perubahan dan anggota tersebut dapat melihat folder itu

#### Scenario: Anggota mencoba mengubah keanggotaan folder

- **WHEN** pengguna berperan anggota mencoba menambah orang ke folder tim
- **THEN** sistem menolak dengan galat otorisasi

### Requirement: Akun dinonaktifkan, bukan dihapus

Sistem MUST menyediakan cara bagi admin menonaktifkan akun pengguna yang keluar
dari organisasi, dan MUST NOT menghapus akunnya. Pengguna yang dinonaktifkan MUST
ditolak saat mencoba masuk, dan token yang sudah dipegangnya MUST ditolak pada
permintaan berikutnya. Namanya MUST tetap dapat ditampilkan pada data lama.
Sistem MUST menolak penonaktifan akun admin terakhir yang masih aktif, karena
tanpa admin tidak ada lagi yang dapat membuat akun atau mengelola folder tim.
[ASUMSI — lihat pertanyaan tersisa nomor 22 di proposal]

#### Scenario: Menonaktifkan akun

- **WHEN** admin menonaktifkan akun seorang pengguna
- **THEN** pengguna itu tidak lagi dapat masuk dan permintaan dengan token lamanya
  ditolak

#### Scenario: Anggota mencoba menonaktifkan akun

- **WHEN** pengguna berperan anggota mencoba menonaktifkan akun orang lain
- **THEN** sistem menolak dengan galat otorisasi

#### Scenario: Menonaktifkan admin terakhir

- **WHEN** admin yang tersisa satu-satunya mencoba menonaktifkan akunnya sendiri
  atau akun admin aktif terakhir
- **THEN** sistem menolak permintaan itu dan akun tersebut tetap aktif

#### Scenario: Pengguna nonaktif tidak dapat menjadi PIC

- **WHEN** pengguna menetapkan akun yang sudah dinonaktifkan sebagai PIC sebuah tugas
- **THEN** sistem menolak dan menjelaskan bahwa akun tersebut tidak aktif

### Requirement: Otorisasi diperiksa di sisi server

Sistem MUST memeriksa peran dan hak akses pada setiap permintaan API.
Menyembunyikan kontrol di antarmuka MUST NOT dianggap sebagai pengamanan.

#### Scenario: Permintaan langsung ke API tanpa lewat antarmuka

- **WHEN** pengguna anggota memanggil endpoint khusus admin secara langsung
- **THEN** sistem menolak dengan galat otorisasi, sama seperti jika ia menekan
  tombol yang disembunyikan
