# tasklane

Repo latihan untuk pelatihan **Spec-Driven Development dengan Claude Code**
— PT Kreasindo Cipta Teknologi × JuaraCoding.

Repo ini sengaja **kosong dari logika aplikasi**. Yang sudah disiapkan cuma
kerangkanya, supaya jam kelas tidak habis untuk urusan pemasangan.
Isinya Anda bangun sendiri selama dua hari.

## Cara mulai

```bash
npm install
npm run build      # membangun packages/shared
npm run doctor     # memeriksa kesiapan lingkungan
```

Jalankan aplikasinya di dua terminal:

```bash
npm run dev:api    # http://localhost:3001
npm run dev:web    # http://localhost:5173
```

Buka http://localhost:5173. Kalau tulisannya "terhubung", kerangka Anda beres.

## Isi repo

```
packages/shared    kontrak tipe bersama — masih kosong, Anda isi di Sesi 4
packages/api       Express + TypeScript, baru ada /api/health
packages/web       React + Vite, halaman masih kosong
scripts/doctor.mjs pemeriksa kesiapan lingkungan
.github/workflows  CI gate — dibahas di Sesi 8
.env               isinya palsu, dipakai menguji permissions.deny di Sesi 2
```

## Aturan yang berlaku sejak hari pertama

1. **Tipe domain hanya didefinisikan di `packages/shared`.**
   Jangan pernah menyalinnya ke `api` atau `web`. Alasannya dibahas di Sesi 4,
   dan akibatnya Anda rasakan sendiri di Sesi 5.
2. **Setiap lab ditutup dengan commit.** Pesan commit-nya ada di tiap materi.
3. **`.claude/settings.json` ikut di-commit. `.claude/settings.local.json` tidak.**

## Kalau lab Anda tidak selesai

Ada checkpoint di tiap akhir sesi:

```bash
git checkout checkpoint/s1    # kondisi setelah Sesi 1
git checkout checkpoint/s2    # setelah Sesi 2
...
```

Ambil checkpoint yang sesuai, lalu ikut lagi dari sesi berikutnya.
Tidak perlu sungkan — ini memang disediakan untuk itu.

## Perintah lain

| Perintah | Gunanya |
|---|---|
| `npm run doctor` | Memeriksa Node.js, OpenSpec, dan kesiapan repo |
| `npm run build` | Membangun `packages/shared` |
| `npm run lint` | Memeriksa tipe di tiga package |
| `npm test` | Menjalankan test |
