## Purpose

Menyediakan wadah tempat tugas hidup: folder tim yang dibagi ke beberapa orang,
dan folder pribadi yang hanya bisa dilihat pemiliknya.

## ADDED Requirements

### Requirement: Dua jenis folder

Sistem MUST menyediakan dua jenis folder: `tim` dan `pribadi`. Folder tim MUST
dapat dibagi ke beberapa pengguna. Folder pribadi MUST hanya dapat diakses oleh
pemiliknya. Jenis folder MUST NOT diubah setelah folder dibuat. [ASUMSI]

#### Scenario: Membuat folder pribadi

- **WHEN** pengguna mana pun membuat folder pribadi
- **THEN** sistem membuat folder itu dengan dirinya sebagai pemilik, dan folder
  tersebut tidak muncul di daftar folder pengguna lain

#### Scenario: Membuat folder tim

- **WHEN** admin membuat folder tim
- **THEN** sistem membuat folder itu dan hanya anggota yang ditambahkan yang
  dapat melihatnya

#### Scenario: Anggota mencoba membuat folder tim

- **WHEN** pengguna berperan anggota mencoba membuat folder tim
- **THEN** sistem menolak dengan galat otorisasi [ASUMSI]

### Requirement: Folder tidak bersarang

Sistem MUST menyimpan folder dalam struktur rata. Sebuah folder MUST NOT
memiliki folder induk atau folder anak. [ASUMSI]

#### Scenario: Daftar folder

- **WHEN** pengguna membuka daftar folder
- **THEN** sistem menampilkan satu tingkat folder saja, tanpa hierarki

### Requirement: Akses folder dibatasi keanggotaan

Sistem MUST menolak setiap operasi baca atau tulis pada folder oleh pengguna
yang bukan anggota folder tim tersebut atau bukan pemilik folder pribadi tersebut.
Admin MUST NOT melihat isi folder pribadi milik orang lain — peran admin MUST NOT
memberi jalan pintas apa pun ke folder pribadi.

Bentuk penolakannya berbeda menurut jenis folder. Folder tim MUST ditolak sebagai
galat otorisasi. Folder pribadi milik orang lain MUST ditolak sebagai **tidak
ditemukan**, karena keberadaan folder pribadi itu sendiri MUST NOT dikonfirmasi
kepada siapa pun selain pemiliknya.

#### Scenario: Bukan anggota mengakses folder tim

- **WHEN** pengguna yang bukan anggota meminta isi sebuah folder tim
- **THEN** sistem menolak dengan galat otorisasi dan tidak membocorkan nama folder

#### Scenario: Admin mengakses folder pribadi orang lain

- **WHEN** admin meminta isi folder pribadi milik pengguna lain
- **THEN** sistem menjawab bahwa folder tidak ditemukan, sehingga keberadaan
  folder itu tidak terkonfirmasi

#### Scenario: Menebak keberadaan folder pribadi

- **WHEN** pengguna meminta folder pribadi milik orang lain yang benar-benar ada,
  lalu meminta folder pribadi dengan pengenal yang tidak ada sama sekali
- **THEN** sistem memberi jawaban yang tidak dapat dibedakan untuk keduanya

#### Scenario: Pemilik mengakses folder pribadinya

- **WHEN** pemilik meminta isi folder pribadinya sendiri
- **THEN** sistem mengembalikan seluruh tugas di dalamnya

### Requirement: Admin mengelola keanggotaan folder tim

Sistem MUST mengizinkan admin menambah dan mengeluarkan pengguna dari folder tim.
Pengguna yang dikeluarkan MUST langsung kehilangan akses ke folder tersebut.

#### Scenario: Anggota dikeluarkan dari folder

- **WHEN** admin mengeluarkan seorang anggota dari folder tim
- **THEN** permintaan berikutnya dari anggota itu ke folder tersebut ditolak

#### Scenario: Admin mengeluarkan dirinya sendiri

- **WHEN** admin mencoba mengeluarkan dirinya sendiri dari sebuah folder tim
- **THEN** sistem menolak permintaan itu dan keanggotaannya tidak berubah

### Requirement: Tugas orang yang keluar berpindah ke admin

Sistem MUST memindahkan PIC setiap tugas milik pengguna yang dikeluarkan dari
sebuah folder tim kepada **admin**, bukan mengosongkannya dan bukan menghapus
tugasnya. Perpindahan ini MUST terjadi otomatis pada saat pengguna dikeluarkan.
Pendelegasian selanjutnya kepada orang lain MUST dilakukan manual oleh admin;
sistem MUST NOT memilih penerima berikutnya sendiri.

#### Scenario: Anggota yang dikeluarkan masih punya tugas di folder itu

- **WHEN** admin mengeluarkan anggota yang masih menjadi PIC beberapa tugas di
  folder tersebut
- **THEN** sistem memindahkan PIC tugas-tugas itu ke admin, tugasnya tetap ada di
  folder, dan tidak ada tugas yang berakhir tanpa PIC

#### Scenario: Admin mendelegasikan ulang

- **WHEN** admin menetapkan anggota lain sebagai PIC atas tugas yang berpindah
  kepadanya
- **THEN** sistem menyimpan PIC baru itu seperti penggantian PIC biasa

#### Scenario: Tugas yang berpindah muncul di Tugas Saya milik admin

- **WHEN** tugas berpindah kepada admin karena pemiliknya dikeluarkan
- **THEN** tugas itu muncul di papan "Tugas Saya" milik admin sebagai pekerjaan
  yang menunggu didelegasikan

### Requirement: Folder tidak dapat dihapus

Sistem MUST NOT menyediakan cara apa pun untuk menghapus folder — baik oleh
anggota, pemilik, maupun admin. Karena folder tidak dapat dihapus, sistem MUST
NOT memiliki penghapusan berantai yang ikut membuang tugas dan lampiran di
dalamnya.

#### Scenario: Mencoba menghapus folder

- **WHEN** pengguna mana pun, termasuk admin, meminta penghapusan sebuah folder
- **THEN** sistem menolak permintaan itu dan folder beserta isinya tetap utuh

#### Scenario: Antarmuka tidak menawarkan penghapusan

- **WHEN** pengguna membuka daftar folder atau papan sebuah folder
- **THEN** tidak ada tindakan hapus folder yang ditampilkan di mana pun
