# Proposal: tasklane v1

## Permintaan asli dari klien

> "Halo mas, kami butuh aplikasi buat ngatur pekerjaan tim. Jadi tiap orang
> bisa punya daftar tugas sendiri, tapi ada juga yang bisa dishare ke tim.
> Tugasnya bisa dikasih ke orang, ada deadline-nya, terus statusnya kelihatan.
> Kalau bisa tampilannya kayak papan gitu biar enak dilihat. Kira-kira bisa
> selesai kapan ya?"

## Problem statement

Tim klien saat ini mengatur pekerjaan lewat percakapan dan catatan pribadi.
Akibatnya tidak ada satu tempat yang menunjukkan siapa mengerjakan apa dan
sampai kapan, sehingga status pekerjaan harus ditanyakan satu per satu.

Yang dibutuhkan: satu tempat bersama yang menampilkan seluruh pekerjaan tim
beserta penanggung jawab, tenggat, dan kemajuannya.

## Lingkup

Versi pertama mencakup:

- Folder pribadi dan folder bersama
- Membuat, mengubah, dan menghapus task
- Menugaskan task ke satu anggota tim
- Menetapkan deadline pada task
- Tiga status: belum dikerjakan, sedang dikerjakan, selesai
- Tampilan papan berkolom berdasarkan status

## Asumsi

- **[ASUMSI]** Kolom papan disusun berdasarkan status, bukan berdasarkan
  assignee atau deadline. Akan dikonfirmasi saat demo.
- **[ASUMSI]** Deadline cukup berupa tanggal, tanpa jam. Menunggu konfirmasi
  klien.
- **[ASUMSI]** Nama berkas, urutan kolom, dan warna kartu mengikuti pilihan
  kami. Murah diubah kalau klien punya preferensi.
- **[ASUMSI]** Task yang dihapus hilang permanen, tidak diarsipkan.
  Menunggu konfirmasi klien.
- **[ASUMSI]** Satu task ditugaskan ke paling banyak satu orang.

## Non-goals

Berikut sengaja **tidak** dikerjakan di versi pertama. Kalau nanti dibutuhkan,
diajukan sebagai perubahan terpisah.

1. Notifikasi — email, push, maupun di dalam aplikasi
2. Komentar dan lampiran berkas pada task
3. Sub-task atau task bertingkat
4. Laporan dan grafik produktivitas
5. Integrasi kalender atau tool luar
6. Riwayat perubahan dan audit trail
7. Lebih dari satu ruang kerja atau organisasi
8. Aplikasi mobile khusus

## Yang masih menunggu jawaban klien

Lihat `pertanyaan-klien.md`. Beberapa di antaranya mempengaruhi lingkup kerja,
jadi jawabannya dibutuhkan sebelum estimasi waktu bisa diberikan.
