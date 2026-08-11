# Apa yang Boleh Ditempel ke AI

Satu halaman. Kalau lebih, tidak akan dibaca.

## Boleh langsung

- Pesan error umum, tanpa data di dalamnya
- Potongan kode buatan sendiri yang bukan milik klien
- Dokumentasi library dan pertanyaan konsep
- Struktur folder dan nama modul
- Data contoh yang dibuat sendiri (bukan data nyata)

## Boleh, tapi cek dulu

- Kode milik klien — cek kontraknya menyebut pemakaian layanan pihak ketiga atau tidak
- Skema database klien — sama, cek kontrak
- Logika bisnis klien — kalau ragu, tanya ke atasan atau legal

## Tidak pernah boleh

- Kredensial apa pun: password, API key, token, connection string
- Data pribadi nyata: nama, NIK, nomor telepon, alamat, email pelanggan
- Data produksi, dump database, hasil query berisi data asli
- Isi berkas `.env` atau konfigurasi produksi
- Kunci privat, sertifikat, berkas `.pem` atau `.key`

## Kalau terlanjur

1. Ganti kredensial yang kebawa. Hari ini juga, jangan besok.
2. Catat: apa yang kebawa, kapan, dan lewat mana.
3. Beri tahu tech lead. **Tidak ada sanksi untuk yang lapor cepat.**
4. Kalau yang kebawa data pribadi pelanggan klien, naikkan ke manajemen hari itu juga.

## Kalau ragu, tanya siapa

Tech lead project yang bersangkutan. Kalau menyangkut kontrak atau data
pribadi, naikkan ke manajemen.

---

## Empat tingkat data

| Tingkat | Isinya | Boleh masuk prompt? |
|---|---|---|
| 1 — Publik | Dokumentasi, error umum, pertanyaan konsep | Bebas |
| 2 — Internal | Kode sendiri yang bukan milik klien | Boleh, sesuai kontrak |
| 3 — Terbatas | Kode klien, skema database, logika bisnis | Cuma kalau kontraknya mengizinkan |
| 4 — Rahasia | Kredensial, data pribadi, data produksi, isi `.env` | Tidak pernah |
