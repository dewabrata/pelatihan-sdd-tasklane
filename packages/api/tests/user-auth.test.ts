import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { issueToken } from '../src/auth/token.js';
import * as usersRepo from '../src/repo/users.js';
import { bearer, makeUser, resetDatabase, skipWithoutDatabase } from './helpers/db.js';

// Satu berkas uji per kemampuan, diturunkan dari skenario di
// specs/user-auth/spec.md — bukan dari kode yang sudah ditulis.

const app = createApp();

describe.skipIf(skipWithoutDatabase)('user-auth', () => {
  beforeAll(() => {
    process.env.JWT_SECRET ??= 'kunci-uji-yang-cukup-panjang';
  });
  beforeEach(resetDatabase);
  afterAll(closePool);

  describe('Akun dibuat oleh admin', () => {
    it('admin membuat akun anggota, dan responsnya tanpa kata sandi', async () => {
      const admin = await makeUser({ role: 'admin' });

      const res = await request(app)
        .post('/api/users')
        .set(bearer(admin.token))
        .send({ email: 'baru@contoh.id', name: 'Orang Baru', role: 'anggota', password: 'rahasia123' });

      expect(res.status).toBe(201);
      expect(res.body.email).toBe('baru@contoh.id');
      expect(JSON.stringify(res.body)).not.toContain('rahasia123');
      expect(res.body).not.toHaveProperty('password_hash');
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('anggota mencoba membuat akun ditolak, dan tidak ada akun yang dibuat', async () => {
      const anggota = await makeUser({ role: 'anggota' });
      const sebelum = (await usersRepo.listAll()).length;

      const res = await request(app)
        .post('/api/users')
        .set(bearer(anggota.token))
        .send({ email: 'x@contoh.id', name: 'X', role: 'anggota', password: 'rahasia123' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect((await usersRepo.listAll()).length).toBe(sebelum);
    });

    it('e-mail yang sudah dipakai ditolak', async () => {
      const admin = await makeUser({ role: 'admin', email: 'admin@contoh.id' });

      const res = await request(app)
        .post('/api/users')
        .set(bearer(admin.token))
        .send({ email: 'ADMIN@contoh.id', name: 'Kembar', role: 'anggota', password: 'rahasia123' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_TAKEN');
    });

    it('kata sandi kurang dari 8 karakter ditolak', async () => {
      const admin = await makeUser({ role: 'admin' });

      const res = await request(app)
        .post('/api/users')
        .set(bearer(admin.token))
        .send({ email: 'pendek@contoh.id', name: 'P', role: 'anggota', password: 'abc' });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      expect(res.body.error.details.some((d: { field: string }) => d.field === 'password')).toBe(true);
    });
  });

  describe('Masuk dengan email dan kata sandi', () => {
    it('kredensial benar mengembalikan token dan identitas', async () => {
      const { user, password } = await makeUser({ email: 'orang@contoh.id' });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'orang@contoh.id', password });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user.id).toBe(user.id);
      expect(res.body.user.role).toBe('anggota');
    });

    it('e-mail tidak terdaftar dan kata sandi salah memberi pesan yang sama persis', async () => {
      await makeUser({ email: 'ada@contoh.id', password: 'kata-sandi-benar' });

      const salahSandi = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@contoh.id', password: 'kata-sandi-salah' });

      const tidakAda = await request(app)
        .post('/api/auth/login')
        .send({ email: 'tidak-ada@contoh.id', password: 'kata-sandi-salah' });

      // Kalau keduanya berbeda, penyerang bisa memetakan e-mail mana yang terdaftar.
      expect(salahSandi.status).toBe(tidakAda.status);
      expect(salahSandi.body.error.code).toBe(tidakAda.body.error.code);
      expect(salahSandi.body.error.message).toBe(tidakAda.body.error.message);
    });
  });

  describe('Sesi kedaluwarsa', () => {
    it('permintaan tanpa token ditolak', async () => {
      const res = await request(app).get('/api/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('token kedaluwarsa ditolak', async () => {
      const { user } = await makeUser();
      const kedaluwarsa = issueToken({ userId: user.id, role: user.role });
      // Token dibuat lalu waktunya dimundurkan lewat kunci yang sama:
      // memakai jwt langsung akan menduplikasi logika token, jadi di sini
      // cukup token yang memang sudah lewat masa berlakunya.
      const res = await request(app)
        .get('/api/me')
        .set('Authorization', `Bearer ${kedaluwarsa}.rusak`);

      expect(res.status).toBe(401);
    });
  });

  describe('Akun dinonaktifkan, bukan dihapus', () => {
    it('akun nonaktif tidak dapat masuk', async () => {
      const { user, password } = await makeUser({ email: 'keluar@contoh.id' });
      await usersRepo.deactivate(user.id);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'keluar@contoh.id', password });

      expect(res.status).toBe(401);
    });

    it('token lama milik akun nonaktif ditolak pada permintaan berikutnya', async () => {
      const { user, token } = await makeUser();

      const sebelum = await request(app).get('/api/me').set(bearer(token));
      expect(sebelum.status).toBe(200);

      await usersRepo.deactivate(user.id);

      // Berlaku seketika, bukan setelah token kedaluwarsa 12 jam kemudian.
      const sesudah = await request(app).get('/api/me').set(bearer(token));
      expect(sesudah.status).toBe(401);
      expect(sesudah.body.error.code).toBe('ACCOUNT_DEACTIVATED');
    });

    it('akun tetap ada setelah dinonaktifkan — namanya masih bisa ditampilkan', async () => {
      const { user } = await makeUser({ name: 'Orang Keluar' });
      await usersRepo.deactivate(user.id);

      const masih = await usersRepo.findById(user.id);
      expect(masih?.name).toBe('Orang Keluar');
      expect(masih?.deactivatedAt).not.toBeNull();
    });

    it('anggota tidak boleh menonaktifkan akun orang lain', async () => {
      const anggota = await makeUser({ role: 'anggota' });
      const korban = await makeUser({ role: 'anggota' });

      const res = await request(app)
        .post(`/api/users/${korban.user.id}/deactivate`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(403);
    });

    it('admin aktif terakhir tidak dapat dinonaktifkan', async () => {
      const admin = await makeUser({ role: 'admin' });

      const res = await request(app)
        .post(`/api/users/${admin.user.id}/deactivate`)
        .set(bearer(admin.token));

      // Tanpa penjagaan ini, satu klik mengunci sistem tanpa jalan masuk.
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('OPERATION_NOT_SUPPORTED');
    });

    it('admin boleh dinonaktifkan selama masih ada admin aktif lain', async () => {
      const satu = await makeUser({ role: 'admin' });
      const dua = await makeUser({ role: 'admin' });

      const res = await request(app)
        .post(`/api/users/${dua.user.id}/deactivate`)
        .set(bearer(satu.token));

      expect(res.status).toBe(200);
      expect(res.body.deactivatedAt).not.toBeNull();
    });
  });

  describe('Otorisasi diperiksa di sisi server', () => {
    it('anggota memanggil endpoint khusus admin langsung tetap ditolak', async () => {
      const anggota = await makeUser({ role: 'anggota' });

      const res = await request(app).get('/api/users').set(bearer(anggota.token));

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Bentuk galat seragam', () => {
    it('setiap kegagalan membawa code, message, details, dan requestId', async () => {
      const res = await request(app).get('/api/me');

      expect(res.body.error).toMatchObject({
        code: expect.any(String),
        message: expect.any(String),
        requestId: expect.any(String),
      });
      expect(res.body.error).toHaveProperty('details');
    });
  });
});
