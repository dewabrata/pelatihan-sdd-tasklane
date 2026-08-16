# tasklane

Repo latihan untuk pelatihan **Spec-Driven Development dengan Claude Code**
— PT Kreasindo Cipta Teknologi × JuaraCoding.

Repo ini sengaja **kosong dari logika aplikasi**. Yang sudah disiapkan cuma
kerangkanya, supaya jam kelas tidak habis untuk urusan pemasangan.
Isinya Anda bangun sendiri selama dua hari.

## Cara mulai

```bash
npm install
npm run build                  # membangun packages/shared
cp .env.example .env           # lalu isi JWT_SECRET (lihat di bawah)
docker compose up -d           # PostgreSQL di localhost:5435
npm run migrate --workspace packages/api
```

Buat akun admin pertama. **Tanpa ini sistem tidak bisa dipakai sama sekali** —
akun hanya dibuat admin, dan tidak ada pendaftaran mandiri:

```bash
npm run seed:admin --workspace packages/api
```

Jalankan aplikasinya di dua terminal:

```bash
npm run dev:api    # http://localhost:3001
npm run dev:web    # http://localhost:5173
```

Buka http://localhost:5173 dan masuk dengan `ADMIN_EMAIL` / `ADMIN_PASSWORD`
dari `.env`.

### Kalau port 5435 sudah dipakai

Ubah di `docker-compose.yml` dan `DATABASE_URL` di `.env` secara bersamaan.
Angka 5435 dipilih karena 5432–5434 sering sudah terpakai PostgreSQL lain di
mesin pengembang.

### JWT_SECRET

Minimal 16 karakter — server sengaja menolak jalan dengan kunci yang lebih
pendek. Bangkitkan yang acak:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Mengganti kunci ini membuat **semua** token yang beredar tidak berlaku, sehingga
semua orang harus masuk kembali. Itu satu-satunya cara memaksa keluar, karena
server tidak menyimpan daftar sesi.

## Isi repo

```
packages/shared         kontrak tipe bersama — SEMUA tipe domain ada di sini
packages/api            Express + TypeScript + PostgreSQL
packages/api/migrations berkas migrasi SQL, dijalankan lewat npm run migrate
packages/web            React + Vite + Tailwind
docker-compose.yml      PostgreSQL untuk pengembangan lokal
scripts/doctor.mjs      pemeriksa kesiapan lingkungan
.github/workflows       CI gate
.env                    kredensial lokal — tidak di-commit
.env.example            template yang di-commit
uploads/                lampiran yang diunggah — tidak di-commit
```

## Kapasitas disk untuk lampiran

Klien memperkirakan **50–100 MB per orang**, dengan batas 10 MB per berkas.
Rencanakan kapasitas dari angka itu: 100 pengguna ≈ 5–10 GB.

Angka tersebut **tidak ditegakkan sistem** sebagai kuota — tidak ada kode yang
menolak unggahan orang yang sudah melewati jatahnya. Ditambah lagi tugas yang
diarsipkan tidak pernah dibuang, jadi pemakaian disk hanya naik. **Tim IT perlu
memantau sisa ruang disk sendiri**; gejala kehabisan ruang berupa unggahan yang
gagal, bukan peringatan dari aplikasi.

## Cadangan dan pemulihan

Basis data adalah satu-satunya tempat data hidup, dan direktori `uploads/`
menyimpan berkas fisiknya. **Keduanya harus dicadangkan bersama** — basis data
tanpa `uploads/` menghasilkan daftar lampiran yang semuanya gagal diunduh.

```bash
# Cadangkan
pg_dump "$DATABASE_URL" > tasklane-$(date +%F).sql
tar czf uploads-$(date +%F).tar.gz uploads/

# Pulihkan
psql "$DATABASE_URL" < tasklane-2026-08-15.sql
tar xzf uploads-2026-08-15.tar.gz
```

**Uji pemulihannya secara berkala.** Cadangan yang tidak pernah diuji baru
ketahuan gagal saat datanya sudah hilang, dan saat itu sudah terlambat.

## Aturan yang berlaku sejak hari pertama

1. **Tipe domain hanya didefinisikan di `packages/shared`.**
   Jangan pernah menyalinnya ke `api` atau `web`. Alasannya dibahas di Sesi 4,
   dan akibatnya Anda rasakan sendiri di Sesi 5.
2. **Setiap lab ditutup dengan commit.** Pesan commit-nya ada di tiap materi.
3. **`.claude/settings.json` ikut di-commit. `.claude/settings.local.json` tidak.**

## Kalau lab Anda tidak selesai

Ada checkpoint di tiap akhir sesi. Sejak repo dirapikan menjadi satu cabang
`main`, checkpoint disimpan sebagai **tag**, bukan cabang:

```bash
git checkout checkpoint-s1    # kondisi setelah Sesi 1
git checkout checkpoint-s2    # setelah Sesi 2
git checkout checkpoint-s3
git checkout checkpoint-s4
```

Ambil checkpoint yang sesuai, lalu ikut lagi dari sesi berikutnya.
Tidak perlu sungkan — ini memang disediakan untuk itu.

Tag menaruh Anda dalam keadaan *detached HEAD*. Kalau mau melanjutkan kerja
dari situ, buat cabang sendiri:

```bash
git checkout -b latihan-saya checkpoint-s2
```

## Perintah lain

| Perintah | Gunanya |
|---|---|
| `npm run doctor` | Memeriksa Node.js, OpenSpec, dan kesiapan repo |
| `npm run build` | Membangun `packages/shared` |
| `npm run lint` | Memeriksa tipe di tiga package |
| `npm test` | Menjalankan test |

## Catatan demo — empat hal yang perlu ditunjukkan sejak awal

Keempat hal ini adalah perilaku yang **disengaja** dan tercatat di
`openspec/changes/tasklane-core/`, tetapi paling sering dikira cacat. Tunjukkan
secara eksplisit di demo pertama; jangan tunggu klien menemukannya sendiri
setelah serah terima.

1. **Papan tidak menyegarkan sendiri.** Buka papan yang sama di dua jendela,
   pindahkan kartu di satu sisi, lalu tunjukkan sisi lain belum berubah sampai
   halaman dimuat ulang. Perubahan terakhir yang tersimpan menang, tanpa
   peringatan.

2. **Tidak ada notifikasi apa pun.** Tugaskan tugas kepada seseorang dan
   tunjukkan bahwa orang itu tidak menerima apa-apa — tidak ada e-mail, tidak
   ada lonceng. Termasuk saat tugas orang yang keluar berpindah ke admin:
   satu-satunya cara admin mengetahuinya adalah membuka "Tugas Saya" sendiri.

3. **Menghapus tugas permanen, mengarsipkan tidak.** Tunjukkan bedanya. Tugas
   yang dihapus hilang bersama lampirannya dan tidak ada tempat sampah; tugas
   yang diarsipkan tetap utuh dan bisa dikembalikan.

4. **Folder tidak bisa dihapus.** Tidak ada tombolnya di mana pun. Konsekuensi
   yang perlu disebut: folder yang sudah tidak terpakai akan menumpuk di daftar
   selamanya, karena arsip folder juga belum ada.

Satu batasan tambahan yang tidak terlihat sebagai fitur yang hilang:
**seret-lepas tidak punya alternatif papan ketik.** Memindahkan tugas hanya
mungkin dengan tetikus.
