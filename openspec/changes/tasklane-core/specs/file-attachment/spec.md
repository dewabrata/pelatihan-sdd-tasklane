## Purpose

Memungkinkan tim menaruh dokumen pendukung langsung pada tugas maupun pada
folder, sehingga berkas yang relevan berada di tempat pekerjaannya dibahas,
bukan tersebar di surel.

## ADDED Requirements

### Requirement: Lampiran menempel pada tugas atau pada folder

Sistem MUST mengizinkan lampiran diunggah ke sebuah tugas **atau** langsung ke
sebuah folder. Setiap lampiran MUST menempel pada tepat satu induk — sebuah tugas
atau sebuah folder, tidak keduanya dan tidak tanpa induk. Lampiran folder MUST
tetap ada meskipun seluruh tugas di folder itu dihapus.

#### Scenario: Mengunggah lampiran ke tugas

- **WHEN** anggota folder mengunggah berkas ke sebuah tugas
- **THEN** sistem menyimpan berkas itu dan menampilkannya di daftar lampiran tugas
  tersebut, lengkap dengan nama berkas, ukuran, pengunggah, dan waktu unggah

#### Scenario: Mengunggah lampiran ke folder

- **WHEN** anggota folder mengunggah berkas langsung ke folder, tanpa memilih tugas
- **THEN** sistem menyimpan berkas itu sebagai lampiran folder dan menampilkannya
  di daftar lampiran folder, dengan keterangan yang sama

#### Scenario: Lampiran folder tidak ikut hilang bersama tugas

- **WHEN** seluruh tugas di sebuah folder dihapus
- **THEN** lampiran yang menempel pada folder itu tetap ada dan tetap dapat diunduh

#### Scenario: Mengunggah ke tugas yang tidak dapat diakses

- **WHEN** pengguna mengunggah berkas ke tugas di folder yang bukan haknya
- **THEN** sistem menolak dengan galat otorisasi dan tidak menyimpan berkas apa pun

#### Scenario: Mengunggah ke folder yang tidak dapat diakses

- **WHEN** pengguna mengunggah berkas ke folder yang bukan haknya
- **THEN** sistem menolak dengan galat otorisasi dan tidak menyimpan berkas apa pun

### Requirement: Batas ukuran berkas

Sistem MUST menolak berkas yang lebih besar dari 10 MB. Sistem MUST NOT
menerapkan kuota total per pengguna atau per folder — perkiraan klien sebesar
50–100 MB per orang dipakai untuk merencanakan kapasitas disk, bukan ditegakkan
sebagai batas.
[ASUMSI pada bagian kuota — lihat pertanyaan tersisa nomor 28 di proposal]

#### Scenario: Berkas dalam batas

- **WHEN** pengguna mengunggah berkas berukuran 10 MB atau kurang
- **THEN** sistem menerimanya

#### Scenario: Berkas melebihi batas

- **WHEN** pengguna mengunggah berkas lebih besar dari 10 MB
- **THEN** sistem menolak dan menyebutkan batas ukurannya

### Requirement: Mengunduh lampiran dibatasi akses folder

Sistem MUST mengizinkan pengunduhan lampiran hanya oleh pengguna yang punya akses
ke folder induknya — folder tempat tugas berada bagi lampiran tugas, atau folder
itu sendiri bagi lampiran folder. Tautan unduh MUST NOT dapat dipakai oleh pihak
yang tidak berhak sekalipun tautannya diketahui. Sistem MUST NOT menerapkan
pembatasan tambahan di luar keanggotaan folder — tidak ada tingkat kerahasiaan
per berkas.

#### Scenario: Anggota folder mengunduh

- **WHEN** anggota folder meminta unduhan sebuah lampiran
- **THEN** sistem mengirimkan berkas itu

#### Scenario: Bukan anggota menebak tautan unduh

- **WHEN** pengguna yang bukan anggota folder mengakses tautan unduh lampiran
- **THEN** sistem menolak dengan galat otorisasi

### Requirement: Menghapus lampiran

Sistem MUST mengizinkan anggota folder menghapus lampiran. Penghapusan MUST
membuang berkas dari penyimpanan, bukan sekadar menyembunyikannya. [ASUMSI]

#### Scenario: Menghapus lampiran

- **WHEN** anggota folder menghapus sebuah lampiran
- **THEN** sistem membuang berkas itu dari penyimpanan dan mengeluarkannya dari
  daftar lampiran tugas

#### Scenario: Tugas induk dihapus

- **WHEN** sebuah tugas dihapus
- **THEN** seluruh lampirannya ikut terbuang dari penyimpanan

#### Scenario: Tugas induk diarsipkan

- **WHEN** sebuah tugas diarsipkan
- **THEN** lampirannya tetap tersimpan dan tetap dapat diunduh dari arsip

### Requirement: Tanpa pratinjau dan tanpa versi

Sistem MUST NOT menyediakan pratinjau isi berkas di dalam aplikasi, riwayat
versi berkas, atau pencarian atas isi berkas. Mengunggah berkas dengan nama yang
sama menghasilkan lampiran baru, bukan versi baru. [ASUMSI]

#### Scenario: Mengunggah nama berkas yang sama dua kali

- **WHEN** pengguna mengunggah berkas dengan nama yang sudah ada di tugas itu
- **THEN** sistem menyimpannya sebagai lampiran terpisah dan keduanya tetap ada
