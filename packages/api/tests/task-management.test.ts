import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import * as foldersRepo from '../src/repo/folders.js';
import * as tasksRepo from '../src/repo/tasks.js';
import * as usersRepo from '../src/repo/users.js';
import { bearer, makeUser, resetDatabase, skipWithoutDatabase } from './helpers/db.js';

// Diturunkan dari specs/task-management/spec.md.

const app = createApp();

describe.skipIf(skipWithoutDatabase)('task-management', () => {
  beforeEach(resetDatabase);
  afterAll(closePool);

  async function siapkan() {
    const admin = await makeUser({ role: 'admin' });
    const anggota = await makeUser();
    const folder = await foldersRepo.create({
      name: 'Tim', kind: 'tim', ownerId: admin.user.id,
    });
    await foldersRepo.addMember(folder.id, anggota.user.id);
    return { admin, anggota, folder };
  }

  describe('Tugas selalu berada di dalam satu folder', () => {
    it('tugas baru dimulai dari "belum dikerjakan"', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: 'Susun laporan' });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe('belum_dikerjakan');
      expect(res.body.folderId).toBe(folder.id);
    });

    it('membuat tugas di folder yang bukan haknya ditolak', async () => {
      const { folder } = await siapkan();
      const orangLuar = await makeUser();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(orangLuar.token))
        .send({ title: 'Menyusup' });

      expect([403, 404]).toContain(res.status);
    });

    it('judul kosong ditolak', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: '   ' });

      // Spasi saja sama dengan tidak ada judul.
      expect(res.status).toBe(422);
      expect(res.body.error.details[0].field).toBe('title');
    });

    it('memindahkan tugas ke folder lain ditolak', async () => {
      const { admin, anggota, folder } = await siapkan();
      const lain = await foldersRepo.create({
        name: 'Tim Lain', kind: 'tim', ownerId: admin.user.id,
      });
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tetap di sini', description: null,
        picId: null, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}`)
        .set(bearer(anggota.token))
        .send({ folderId: lain.id });

      // Ditolak, bukan diabaikan diam-diam.
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('OPERATION_NOT_SUPPORTED');
      expect((await tasksRepo.findById(tugas.id))?.folderId).toBe(folder.id);
    });
  });

  describe('Satu tugas satu PIC', () => {
    it('PIC harus anggota folder', async () => {
      const { anggota, folder } = await siapkan();
      const orangLuar = await makeUser();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: 'Tugas', picId: orangLuar.user.id });

      expect(res.body.error.code).toBe('PIC_NOT_MEMBER');
    });

    it('PIC yang akunnya nonaktif ditolak', async () => {
      const { anggota, folder } = await siapkan();
      const keluar = await makeUser();
      await foldersRepo.addMember(folder.id, keluar.user.id);
      await usersRepo.deactivate(keluar.user.id);

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: 'Tugas', picId: keluar.user.id });

      expect(res.body.error.code).toBe('PIC_DEACTIVATED');
    });

    it('PIC dapat didelegasikan ke orang lain, tetap satu orang', async () => {
      const { admin, anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}`)
        .set(bearer(anggota.token))
        .send({ picId: admin.user.id });

      expect(res.status).toBe(200);
      expect(res.body.picId).toBe(admin.user.id);
    });

    it('PIC dapat dikosongkan dengan mengirim null', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}`)
        .set(bearer(anggota.token))
        .send({ picId: null });

      expect(res.body.picId).toBeNull();
    });

    it('field yang tidak dikirim tidak ikut berubah', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Judul asli', description: 'Deskripsi asli',
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}`)
        .set(bearer(anggota.token))
        .send({ title: 'Judul baru' });

      // Mengirim null berarti "kosongkan"; tidak mengirim berarti "jangan ubah".
      expect(res.body.title).toBe('Judul baru');
      expect(res.body.description).toBe('Deskripsi asli');
      expect(res.body.picId).toBe(anggota.user.id);
    });
  });

  describe('Tanggal mulai dan tenggat sampai ke jam', () => {
    it('tenggat menyimpan jamnya, bukan hanya tanggal', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: 'Rapat', dueAt: '2026-09-01T10:30:00.000Z' });

      expect(res.status).toBe(201);
      expect(new Date(res.body.dueAt).toISOString()).toBe('2026-09-01T10:30:00.000Z');
    });

    it('tanggal mulai yang melewati tenggat ditolak', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({
          title: 'Terbalik',
          startAt: '2026-09-02T00:00:00.000Z',
          dueAt: '2026-09-01T00:00:00.000Z',
        });

      expect(res.status).toBe(422);
    });

    it('mengubah satu tanggal saja tetap diperiksa terhadap nilai akhir', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null, picId: null,
        startAt: '2026-09-01T00:00:00.000Z', dueAt: '2026-09-10T00:00:00.000Z',
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}`)
        .set(bearer(anggota.token))
        .send({ dueAt: '2026-08-01T00:00:00.000Z' });

      expect(res.status).toBe(422);
    });

    it('waktu yang tidak sah ditolak dan tugas tidak berubah', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/tasks`)
        .set(bearer(anggota.token))
        .send({ title: 'Tugas', dueAt: 'besok pagi' });

      expect(res.status).toBe(422);
    });
  });

  describe('Tiga status tetap', () => {
    it('perpindahan mundur diterima tanpa syarat', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}/status`)
        .set(bearer(anggota.token))
        .send({ status: 'sedang_dikerjakan' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('sedang_dikerjakan');
    });

    it('status di luar daftar ditolak', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null,
        picId: null, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .patch(`/api/tasks/${tugas.id}/status`)
        .set(bearer(anggota.token))
        .send({ status: 'review' });

      expect(res.status).toBe(422);
    });
  });

  describe('Tenggat lewat hanya mengubah tampilan', () => {
    it('tugas lewat tenggat ditandai terlambat, statusnya tetap', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Telat', description: null, picId: null,
        startAt: null, dueAt: '2020-01-01T00:00:00.000Z',
      });

      const res = await request(app).get(`/api/tasks/${tugas.id}`).set(bearer(anggota.token));

      expect(res.body.isOverdue).toBe(true);
      expect(res.body.status).toBe('belum_dikerjakan');
    });

    it('tugas selesai tidak pernah ditandai terlambat', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Beres', description: null, picId: null,
        startAt: null, dueAt: '2020-01-01T00:00:00.000Z',
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');

      const res = await request(app).get(`/api/tasks/${tugas.id}`).set(bearer(anggota.token));
      expect(res.body.isOverdue).toBe(false);
    });

    it('tenggat beberapa jam lalu sudah terlambat di hari yang sama', async () => {
      const { anggota, folder } = await siapkan();
      const satuJamLalu = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Jam 10', description: null, picId: null,
        startAt: null, dueAt: satuJamLalu,
      });

      const res = await request(app).get(`/api/tasks/${tugas.id}`).set(bearer(anggota.token));
      // Tidak menunggu pergantian hari.
      expect(res.body.isOverdue).toBe(true);
    });
  });

  describe('Mengarsipkan tugas yang selesai', () => {
    it('tugas selesai dapat diarsipkan dan datanya tetap ada', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Beres', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/archive`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(200);
      expect(res.body.archivedAt).not.toBeNull();
      expect(await tasksRepo.findById(tugas.id)).not.toBeNull();
    });

    it('tugas yang belum selesai tidak dapat diarsipkan', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Masih jalan', description: null,
        picId: null, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/archive`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('TASK_NOT_COMPLETED');
    });

    it('tugas dapat dikembalikan dari arsip ke kolom selesai', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Beres', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');
      await tasksRepo.setArchived(tugas.id, true);

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/unarchive`)
        .set(bearer(anggota.token));

      expect(res.body.archivedAt).toBeNull();
      expect(res.body.status).toBe('selesai');
    });

    it('arsip tunduk pada izin folder yang sama dengan papan', async () => {
      const { folder } = await siapkan();
      const orangLuar = await makeUser();

      const res = await request(app)
        .get(`/api/folders/${folder.id}/archive`)
        .set(bearer(orangLuar.token));

      expect([403, 404]).toContain(res.status);
    });
  });
});
