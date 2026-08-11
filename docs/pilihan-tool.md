# Kriteria Memilih Tool AI untuk Tim

Dibuat di Sesi 1. Bahan untuk rapat penentuan tool standar.

| No | Kriteria | Pertanyaan yang harus dijawab | Bobot | Penilaian awal |
|---|---|---|---|---|
| 1 | Dukungan alur berbasis spec | Bisa menjalankan OpenSpec atau sejenisnya? | Tinggi | |
| 2 | Kendali izin | Bisa melarang baca berkas tertentu, aturannya ikut di repo? | Tinggi | |
| 3 | Model penagihan | Per orang atau per pemakaian? Bisa diprediksi? | Tinggi | |
| 4 | Otomasi | Bisa jalankan perintah otomatis sebelum atau sesudah menyunting? | Sedang | |
| 5 | Kemampuan lintas berkas | Bisa menyunting beberapa berkas dengan rencana dulu? | Sedang | |
| 6 | Kecocokan lingkungan | Jalan di editor yang tim sudah pakai? | Sedang | |
| 7 | Ketahanan jangka panjang | Kalau tool ini tutup besok, apa yang tersisa di kita? | Tinggi | |

## Catatan soal kriteria 7

Pertanyaannya bukan "tool mana yang paling bagus sekarang", tapi
"kalau tool ini hilang besok, apa yang masih ada di tangan kita".

Kalau seluruh pengetahuan project tersimpan di riwayat obrolan sebuah tool,
jawabannya: tidak ada. Kalau tersimpan sebagai berkas di dalam repository,
jawabannya: semuanya masih ada.

## Padanan perintah antar tool

| Tool | Bentuk perintah |
|---|---|
| Claude Code | `/opsx:propose` |
| GitHub Copilot, Cursor | `/opsx-propose` |
| Amazon Q | `@opsx-propose` |
| OpenAI Codex | `$openspec-propose` |
