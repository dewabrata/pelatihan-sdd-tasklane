# Kapan Pakai Agent, Kapan Tidak

Dibuat di Sesi 1. Tabel ini boleh disalin ke repo klien mana pun.

## Empat cara bekerja

| Cara | Apa yang terjadi | Ongkos kalau salah |
|---|---|---|
| Ngetik sendiri | Anda yang menulis, AI tidak dilibatkan | Kecil |
| Edit | Anda tunjuk bagiannya, AI yang mengubah | Kecil |
| Plan mode | AI membaca dan menyusun rencana, tidak mengubah apa pun | Nol |
| Agent | AI membaca, memutuskan, menyunting, menjalankan perintah | Besar |

## Tabel keputusan

| Situasi | Cara yang tepat | Alasannya |
|---|---|---|
| Mengubah tiga baris yang sudah tahu persis | Ngetik sendiri | Menjelaskan ke AI lebih lama daripada mengetiknya |
| Hotfix produksi, sedang panik | Ngetik sendiri | Tidak ada waktu memeriksa hasil AI |
| Ganti nama variabel di satu berkas | Edit | Lingkupnya jelas dan terbatas |
| Menambah fungsi di berkas yang dipahami | Edit | Bisa langsung dinilai benar atau tidak |
| Kode yang belum dipahami sendiri | Plan mode dulu | Harus paham dulu sebelum bisa menilai |
| Perubahan menyentuh beberapa berkas | Plan mode, lalu Agent | Rencana bisa dikoreksi sebelum ada yang berubah |
| Refactoring lintas package | Plan mode, lalu Agent, satu bagian dulu | Kalau sekaligus, sumber masalah tidak ketemu |
| Menulis kode dari spesifikasi yang disetujui | Agent | Arahnya sudah pasti |
| Menulis test untuk kode sendiri | Agent, sesi terpisah | Supaya tidak terbawa asumsi sebelumnya |
| Menelusuri kode lama tanpa dokumentasi | Plan mode | Tujuannya paham, bukan mengubah |

## Pertanyaan penyaring

> Kalau hasilnya salah, apakah saya akan tahu?

Kalau ya — karena paham kodenya, atau ada test yang menangkap, atau
perubahannya kecil — silakan pakai agent.

Kalau tidak — pahami dulu, atau pasang test dulu, atau kerjakan lebih kecil.

## Kebiasaan hemat konteks

1. Batasi lingkup ke satu folder atau satu package
2. Tunjuk berkasnya langsung kalau sudah tahu
3. `/clear` setiap pindah ke tugas yang tidak nyambung
4. `/compact` kalau tugasnya masih sama tapi obrolannya panjang
5. Susun rencana dulu — rencana jelas membuat AI membaca lebih sedikit

## Catatan dari lab

*(Isi dua baris dari pengalaman Lab 1 Anda sendiri di sini.)*
