import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import * as foldersRepo from '../src/repo/folders.js';
import * as tasksRepo from '../src/repo/tasks.js';
import { bearer, makeUser, resetDatabase, skipWithoutDatabase } from './helpers/db.js';

// Diturunkan dari specs/folder-management/spec.md.
//
// Ini berkas uji terpenting di seluruh perubahan: kalau satu rute lolos tanpa
// pemeriksaan izin, "folder pribadi" tidak berarti apa-apa.

const app = createApp();

describe.skipIf(skipWithoutDatabase)('folder-management', () => {
  beforeEach(resetDatabase);
  afterAll(closePool);

  describe('Dua jenis folder', () => {
    it('siapa pun boleh membuat folder pribadi', async () => {
      const anggota = await makeUser({ role: 'anggota' });

      const res = await request(app)
        .post('/api/folders')
        .set(bearer(anggota.token))
        .send({ name: 'Catatan Saya', kind: 'pribadi' });

      expect(res.status).toBe(201);
      expect(res.body.kind).toBe('pribadi');
      expect(res.body.ownerId).toBe(anggota.user.id);
    });

    it('folder pribadi tidak muncul di daftar folder orang lain', async () => {
      const pemilik = await makeUser();
      const orangLain = await makeUser();
      await foldersRepo.create({ name: 'Rahasia', kind: 'pribadi', ownerId: pemilik.user.id });

      const res = await request(app).get('/api/folders').set(bearer(orangLain.token));

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('anggota tidak boleh membuat folder tim', async () => {
      const anggota = await makeUser({ role: 'anggota' });

      const res = await request(app)
        .post('/api/folders')
        .set(bearer(anggota.token))
        .send({ name: 'Tim Produk', kind: 'tim' });

      expect(res.status).toBe(403);
    });

    it('jenis folder tidak dapat diubah setelah dibuat', async () => {
      const admin = await makeUser({ role: 'admin' });
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });

      const res = await request(app)
        .patch(`/api/folders/${folder.id}`)
        .set(bearer(admin.token))
        .send({ name: 'Tim Baru', kind: 'pribadi' });

      expect(res.status).toBe(422);
      expect(res.body.error.details.some((d: { field: string }) => d.field === 'kind')).toBe(true);
    });
  });

  describe('Akses folder dibatasi keanggotaan', () => {
    it('bukan anggota folder tim ditolak dengan galat otorisasi', async () => {
      const admin = await makeUser({ role: 'admin' });
      const orangLuar = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Tim Produk', kind: 'tim', ownerId: admin.user.id,
      });

      const res = await request(app)
        .get(`/api/folders/${folder.id}`)
        .set(bearer(orangLuar.token));

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      // Namanya tidak boleh ikut bocor lewat pesan galat.
      expect(res.body.error.message).not.toContain('Tim Produk');
    });

    it('admin membuka folder pribadi orang lain dijawab TIDAK DITEMUKAN', async () => {
      const admin = await makeUser({ role: 'admin' });
      const pemilik = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Rahasia', kind: 'pribadi', ownerId: pemilik.user.id,
      });

      const res = await request(app)
        .get(`/api/folders/${folder.id}`)
        .set(bearer(admin.token));

      // Bukan 403: membalas 403 sudah mengonfirmasi folder itu ada.
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('folder pribadi yang ada dan yang tidak ada memberi jawaban tak terbedakan', async () => {
      const admin = await makeUser({ role: 'admin' });
      const pemilik = await makeUser();
      const ada = await foldersRepo.create({
        name: 'Rahasia', kind: 'pribadi', ownerId: pemilik.user.id,
      });

      const punyaOrangLain = await request(app)
        .get(`/api/folders/${ada.id}`)
        .set(bearer(admin.token));

      const memangTidakAda = await request(app)
        .get(`/api/folders/${randomUUID()}`)
        .set(bearer(admin.token));

      expect(punyaOrangLain.status).toBe(memangTidakAda.status);
      expect(punyaOrangLain.body.error.code).toBe(memangTidakAda.body.error.code);
      // Termasuk kalimatnya. Perbedaan sekecil apa pun membocorkan keberadaannya.
      expect(punyaOrangLain.body.error.message).toBe(memangTidakAda.body.error.message);
    });

    it('pemilik dapat membuka folder pribadinya sendiri', async () => {
      const pemilik = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Catatan', kind: 'pribadi', ownerId: pemilik.user.id,
      });

      const res = await request(app)
        .get(`/api/folders/${folder.id}`)
        .set(bearer(pemilik.token));

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(folder.id);
    });

    it('setiap rute folder menolak orang luar — bukan hanya satu contoh', async () => {
      const admin = await makeUser({ role: 'admin' });
      const orangLuar = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });

      const rute = [
        request(app).get(`/api/folders/${folder.id}`),
        request(app).patch(`/api/folders/${folder.id}`).send({ name: 'X' }),
        request(app).get(`/api/folders/${folder.id}/members`),
        request(app).post(`/api/folders/${folder.id}/members`).send({ userId: orangLuar.user.id }),
        request(app).delete(`/api/folders/${folder.id}/members/${admin.user.id}`),
        request(app).get(`/api/folders/${folder.id}/attachments`),
      ];

      for (const r of rute) {
        const res = await r.set(bearer(orangLuar.token));
        expect([403, 404]).toContain(res.status);
      }
    });
  });

  describe('Folder tidak dapat dihapus', () => {
    it('permintaan hapus folder ditolak, termasuk dari admin', async () => {
      const admin = await makeUser({ role: 'admin' });
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });

      const res = await request(app)
        .delete(`/api/folders/${folder.id}`)
        .set(bearer(admin.token));

      // Rutenya memang tidak pernah didaftarkan, jadi 404 — bukan 405.
      expect(res.status).toBe(404);
      expect(await foldersRepo.findById(folder.id)).not.toBeNull();
    });
  });

  describe('Tugas orang yang keluar berpindah ke admin', () => {
    it('PIC berpindah ke admin dan ditandai perlu didelegasikan', async () => {
      const admin = await makeUser({ role: 'admin' });
      const anggota = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });
      await foldersRepo.addMember(folder.id, anggota.user.id);

      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Pekerjaan', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .delete(`/api/folders/${folder.id}/members/${anggota.user.id}`)
        .set(bearer(admin.token));

      expect(res.status).toBe(200);
      expect(res.body.reassignedTaskCount).toBe(1);

      const sesudah = await tasksRepo.findById(tugas.id);
      // Tidak dihapus, dan tidak dibiarkan tanpa PIC.
      expect(sesudah?.picId).toBe(admin.user.id);
      expect(sesudah?.needsDelegation).toBe(true);
    });

    it('tanda perlu didelegasikan hilang begitu PIC diganti ke orang lain', async () => {
      const admin = await makeUser({ role: 'admin' });
      const penerus = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });
      await foldersRepo.addMember(folder.id, penerus.user.id);

      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Pekerjaan', description: null,
        picId: admin.user.id, startAt: null, dueAt: null,
      });
      await tasksRepo.reassignPicInFolder(folder.id, admin.user.id, admin.user.id);

      await tasksRepo.update(tugas.id, { picId: penerus.user.id });

      const sesudah = await tasksRepo.findById(tugas.id);
      expect(sesudah?.needsDelegation).toBe(false);
    });

    it('admin tidak dapat mengeluarkan dirinya sendiri', async () => {
      const admin = await makeUser({ role: 'admin' });
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });

      const res = await request(app)
        .delete(`/api/folders/${folder.id}/members/${admin.user.id}`)
        .set(bearer(admin.token));

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('OPERATION_NOT_SUPPORTED');
      expect(await foldersRepo.isMember(folder.id, admin.user.id)).toBe(true);
    });

    it('tugas terarsip tidak ikut dihitung di reassignedTaskCount', async () => {
      const admin = await makeUser({ role: 'admin' });
      const anggota = await makeUser();
      const folder = await foldersRepo.create({
        name: 'Tim', kind: 'tim', ownerId: admin.user.id,
      });
      await foldersRepo.addMember(folder.id, anggota.user.id);

      const hidup = await tasksRepo.create({
        folderId: folder.id, title: 'Masih jalan', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });
      const terarsip = await tasksRepo.create({
        folderId: folder.id, title: 'Sudah beres', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(terarsip.id, 'selesai');
      await tasksRepo.setArchived(terarsip.id, true);

      const res = await request(app)
        .delete(`/api/folders/${folder.id}/members/${anggota.user.id}`)
        .set(bearer(admin.token));

      // Angkanya harus cocok dengan yang benar-benar terlihat di papan admin.
      expect(res.body.reassignedTaskCount).toBe(1);
      expect((await tasksRepo.findById(hidup.id))?.picId).toBe(admin.user.id);
      // PIC tugas terarsip tetap berpindah, hanya tidak dihitung.
      expect((await tasksRepo.findById(terarsip.id))?.picId).toBe(admin.user.id);
    });
  });
});
