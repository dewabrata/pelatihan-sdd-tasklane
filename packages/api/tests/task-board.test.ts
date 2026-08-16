import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import * as foldersRepo from '../src/repo/folders.js';
import * as tasksRepo from '../src/repo/tasks.js';
import { bearer, makeUser, resetDatabase, skipWithoutDatabase } from './helpers/db.js';

// Diturunkan dari specs/task-board/spec.md.

const app = createApp();

describe.skipIf(skipWithoutDatabase)('task-board', () => {
  beforeEach(resetDatabase);
  afterAll(closePool);

  async function siapkan() {
    const admin = await makeUser({ role: 'admin' });
    const anggota = await makeUser({ name: 'Anggota Satu' });
    const folder = await foldersRepo.create({
      name: 'Tim', kind: 'tim', ownerId: admin.user.id,
    });
    await foldersRepo.addMember(folder.id, anggota.user.id);
    return { admin, anggota, folder };
  }

  describe('Papan folder berkolom status', () => {
    it('papan dikirim dalam satu permintaan, terkelompok per status', async () => {
      const { anggota, folder } = await siapkan();
      const a = await tasksRepo.create({
        folderId: folder.id, title: 'A', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      const b = await tasksRepo.create({
        folderId: folder.id, title: 'B', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(b.id, 'sedang_dikerjakan');

      const res = await request(app)
        .get(`/api/folders/${folder.id}/board`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(200);
      expect(res.body.folder.id).toBe(folder.id);
      expect(res.body.belumDikerjakan.map((t: { id: string }) => t.id)).toEqual([a.id]);
      expect(res.body.sedangDikerjakan.map((t: { id: string }) => t.id)).toEqual([b.id]);
      expect(res.body.selesai).toEqual([]);
    });

    it('tugas terarsip tidak pernah muncul di papan', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Beres', description: null,
        picId: null, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');
      await tasksRepo.setArchived(tugas.id, true);

      const papan = await request(app)
        .get(`/api/folders/${folder.id}/board`)
        .set(bearer(anggota.token));
      const arsip = await request(app)
        .get(`/api/folders/${folder.id}/archive`)
        .set(bearer(anggota.token));

      expect(papan.body.selesai).toEqual([]);
      expect(arsip.body.map((t: { id: string }) => t.id)).toEqual([tugas.id]);
    });

    it('folder kosong tetap mengirim tiga kolom, bukan galat', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .get(`/api/folders/${folder.id}/board`)
        .set(bearer(anggota.token));

      expect(res.body).toMatchObject({
        belumDikerjakan: [], sedangDikerjakan: [], selesai: [],
      });
    });
  });

  describe('Kartu tugas menampilkan informasi inti', () => {
    it('kartu membawa PIC dan penanda terlambat', async () => {
      const { anggota, folder } = await siapkan();
      await tasksRepo.create({
        folderId: folder.id, title: 'Telat', description: null,
        picId: anggota.user.id, startAt: null, dueAt: '2020-01-01T00:00:00.000Z',
      });

      const res = await request(app)
        .get(`/api/folders/${folder.id}/board`)
        .set(bearer(anggota.token));

      const kartu = res.body.belumDikerjakan[0];
      expect(kartu.pic.name).toBe('Anggota Satu');
      expect(kartu.isOverdue).toBe(true);
    });

    it('kartu tanpa PIC mengirim pic null, bukan objek kosong', async () => {
      const { anggota, folder } = await siapkan();
      await tasksRepo.create({
        folderId: folder.id, title: 'Belum ditugaskan', description: null,
        picId: null, startAt: null, dueAt: null,
      });

      const res = await request(app)
        .get(`/api/folders/${folder.id}/board`)
        .set(bearer(anggota.token));

      expect(res.body.belumDikerjakan[0].pic).toBeNull();
    });
  });

  describe('Papan "Tugas Saya"', () => {
    it('hanya tugas yang PIC-nya dirinya, lintas folder, dengan nama folder', async () => {
      const { admin, anggota, folder } = await siapkan();
      const folderLain = await foldersRepo.create({
        name: 'Tim Dua', kind: 'tim', ownerId: admin.user.id,
      });
      await foldersRepo.addMember(folderLain.id, anggota.user.id);

      await tasksRepo.create({
        folderId: folder.id, title: 'Punya saya', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });
      await tasksRepo.create({
        folderId: folderLain.id, title: 'Punya saya juga', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });
      await tasksRepo.create({
        folderId: folder.id, title: 'Punya orang lain', description: null,
        picId: admin.user.id, startAt: null, dueAt: null,
      });

      const res = await request(app).get('/api/my-tasks').set(bearer(anggota.token));

      const judul = res.body.belumDikerjakan.map((t: { title: string }) => t.title);
      expect(judul.sort()).toEqual(['Punya saya', 'Punya saya juga']);
      expect(res.body.belumDikerjakan[0].folderName).toBeTruthy();
      expect(res.body.folder).toBeNull();
    });

    it('tugas dari folder yang aksesnya dicabut langsung hilang', async () => {
      const { admin, anggota, folder } = await siapkan();
      await tasksRepo.create({
        folderId: folder.id, title: 'Tugas', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      const sebelum = await request(app).get('/api/my-tasks').set(bearer(anggota.token));
      expect(sebelum.body.belumDikerjakan).toHaveLength(1);

      await request(app)
        .delete(`/api/folders/${folder.id}/members/${anggota.user.id}`)
        .set(bearer(admin.token));

      // Tanpa kode pembersih — JOIN ke folder_members yang mengurusnya.
      const sesudah = await request(app).get('/api/my-tasks').set(bearer(anggota.token));
      expect(sesudah.body.belumDikerjakan).toHaveLength(0);
    });

    it('tugas warisan muncul di Tugas Saya milik admin dengan tanda delegasi', async () => {
      const { admin, anggota, folder } = await siapkan();
      await tasksRepo.create({
        folderId: folder.id, title: 'Warisan', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });

      await request(app)
        .delete(`/api/folders/${folder.id}/members/${anggota.user.id}`)
        .set(bearer(admin.token));

      const res = await request(app).get('/api/my-tasks').set(bearer(admin.token));
      const kartu = res.body.belumDikerjakan[0];

      expect(kartu.title).toBe('Warisan');
      expect(kartu.needsDelegation).toBe(true);
    });

    it('tugas terarsip tidak muncul di Tugas Saya', async () => {
      const { anggota, folder } = await siapkan();
      const tugas = await tasksRepo.create({
        folderId: folder.id, title: 'Beres', description: null,
        picId: anggota.user.id, startAt: null, dueAt: null,
      });
      await tasksRepo.updateStatus(tugas.id, 'selesai');
      await tasksRepo.setArchived(tugas.id, true);

      const res = await request(app).get('/api/my-tasks').set(bearer(anggota.token));
      expect(res.body.selesai).toEqual([]);
    });

    it('papan kosong bukan galat', async () => {
      const orang = await makeUser();
      const res = await request(app).get('/api/my-tasks').set(bearer(orang.token));

      expect(res.status).toBe(200);
      expect(res.body.belumDikerjakan).toEqual([]);
    });
  });
});
