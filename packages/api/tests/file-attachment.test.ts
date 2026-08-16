import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import * as attachmentsRepo from '../src/repo/attachments.js';
import * as foldersRepo from '../src/repo/folders.js';
import * as tasksRepo from '../src/repo/tasks.js';
import { storedFileExists } from '../src/storage/files.js';
import { bearer, makeUser, resetDatabase, skipWithoutDatabase } from './helpers/db.js';

// Diturunkan dari specs/file-attachment/spec.md.

const app = createApp();

describe.skipIf(skipWithoutDatabase)('file-attachment', () => {
  beforeEach(resetDatabase);
  afterAll(closePool);

  async function siapkan() {
    const admin = await makeUser({ role: 'admin' });
    const anggota = await makeUser();
    const folder = await foldersRepo.create({
      name: 'Tim', kind: 'tim', ownerId: admin.user.id,
    });
    await foldersRepo.addMember(folder.id, anggota.user.id);
    const tugas = await tasksRepo.create({
      folderId: folder.id, title: 'Tugas', description: null,
      picId: null, startAt: null, dueAt: null,
    });
    return { admin, anggota, folder, tugas };
  }

  describe('Lampiran menempel pada tugas atau pada folder', () => {
    it('lampiran tugas tersimpan dengan metadata lengkap', async () => {
      const { anggota, tugas } = await siapkan();

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('isi dokumen'), 'laporan.txt');

      expect(res.status).toBe(201);
      expect(res.body.fileName).toBe('laporan.txt');
      expect(res.body.byteSize).toBe(Buffer.from('isi dokumen').length);
      expect(res.body.uploadedBy).toBe(anggota.user.id);
      expect(res.body.taskId).toBe(tugas.id);
      expect(res.body.folderId).toBeNull();
    });

    it('lampiran folder tidak perlu menempel ke tugas mana pun', async () => {
      const { anggota, folder } = await siapkan();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('pedoman tim'), 'pedoman.pdf');

      expect(res.status).toBe(201);
      expect(res.body.folderId).toBe(folder.id);
      expect(res.body.taskId).toBeNull();
    });

    it('nama berkas di disk tidak pernah keluar lewat API', async () => {
      const { anggota, tugas } = await siapkan();

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('x'), 'rahasia.txt');

      // Yang tidak dikirim tidak bisa ditebak.
      expect(res.body).not.toHaveProperty('storedName');
      expect(res.body).not.toHaveProperty('stored_name');
    });

    it('lampiran folder tetap ada setelah semua tugas dihapus', async () => {
      const { anggota, folder, tugas } = await siapkan();

      await request(app)
        .post(`/api/folders/${folder.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('pedoman'), 'pedoman.pdf');

      await request(app).delete(`/api/tasks/${tugas.id}`).set(bearer(anggota.token));

      const res = await request(app)
        .get(`/api/folders/${folder.id}/attachments`)
        .set(bearer(anggota.token));

      expect(res.body).toHaveLength(1);
    });

    it('mengunggah ke folder yang bukan haknya ditolak tanpa menyimpan apa pun', async () => {
      const { folder } = await siapkan();
      const orangLuar = await makeUser();

      const res = await request(app)
        .post(`/api/folders/${folder.id}/attachments`)
        .set(bearer(orangLuar.token))
        .attach('file', Buffer.from('menyusup'), 'x.txt');

      expect([403, 404]).toContain(res.status);
      expect(await attachmentsRepo.listForFolder(folder.id)).toHaveLength(0);
    });
  });

  describe('Batas ukuran berkas', () => {
    it('berkas tepat 10 MB diterima', async () => {
      const { anggota, tugas } = await siapkan();

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.alloc(10 * 1024 * 1024, 1), 'pas.bin');

      expect(res.status).toBe(201);
    });

    it('berkas lebih dari 10 MB ditolak dan tidak tersimpan', async () => {
      const { anggota, tugas } = await siapkan();

      const res = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1, 1), 'kebesaran.bin');

      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe('FILE_TOO_LARGE');
      expect(await attachmentsRepo.listForTask(tugas.id)).toHaveLength(0);
    });
  });

  describe('Mengunduh lampiran dibatasi akses folder', () => {
    it('anggota folder dapat mengunduh dan isinya utuh', async () => {
      const { anggota, tugas } = await siapkan();
      const unggah = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('isi asli'), 'dok.txt');

      const res = await request(app)
        .get(`/api/attachments/${unggah.body.id}/download`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(200);
      expect(res.text).toBe('isi asli');
    });

    it('bukan anggota tidak bisa mengunduh meski tahu tautannya', async () => {
      const { anggota, tugas } = await siapkan();
      const orangLuar = await makeUser();
      const unggah = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('rahasia'), 'dok.txt');

      const res = await request(app)
        .get(`/api/attachments/${unggah.body.id}/download`)
        .set(bearer(orangLuar.token));

      expect([403, 404]).toContain(res.status);
      expect(res.text).not.toContain('rahasia');
    });

    it('lampiran folder juga tunduk pada penjaga yang sama', async () => {
      const { anggota, folder } = await siapkan();
      const orangLuar = await makeUser();
      const unggah = await request(app)
        .post(`/api/folders/${folder.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('rahasia tim'), 'tim.txt');

      const res = await request(app)
        .get(`/api/attachments/${unggah.body.id}/download`)
        .set(bearer(orangLuar.token));

      expect([403, 404]).toContain(res.status);
    });
  });

  describe('Menghapus lampiran', () => {
    it('menghapus lampiran membuang berkasnya dari disk, bukan menyembunyikan', async () => {
      const { anggota, tugas } = await siapkan();
      const unggah = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('buang saya'), 'dok.txt');

      const lokasi = await attachmentsRepo.findWithLocation(unggah.body.id);
      expect(await storedFileExists(lokasi!.storedName)).toBe(true);

      const res = await request(app)
        .delete(`/api/attachments/${unggah.body.id}`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(204);
      expect(await storedFileExists(lokasi!.storedName)).toBe(false);
    });

    it('menghapus tugas ikut membuang berkas fisik lampirannya', async () => {
      const { anggota, tugas } = await siapkan();
      const unggah = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('ikut terbuang'), 'dok.txt');
      const lokasi = await attachmentsRepo.findWithLocation(unggah.body.id);

      await request(app).delete(`/api/tasks/${tugas.id}`).set(bearer(anggota.token));

      // Bukan cuma barisnya di basis data.
      expect(await storedFileExists(lokasi!.storedName)).toBe(false);
    });

    it('mengarsipkan tugas TIDAK membuang lampirannya', async () => {
      const { anggota, tugas } = await siapkan();
      const unggah = await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('tetap ada'), 'dok.txt');

      await tasksRepo.updateStatus(tugas.id, 'selesai');
      await request(app).post(`/api/tasks/${tugas.id}/archive`).set(bearer(anggota.token));

      const res = await request(app)
        .get(`/api/attachments/${unggah.body.id}/download`)
        .set(bearer(anggota.token));

      expect(res.status).toBe(200);
      expect(res.text).toBe('tetap ada');
    });
  });

  describe('Tanpa pratinjau dan tanpa versi', () => {
    it('nama berkas sama diunggah dua kali menghasilkan dua lampiran terpisah', async () => {
      const { anggota, tugas } = await siapkan();

      await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('versi satu'), 'sama.txt');
      await request(app)
        .post(`/api/tasks/${tugas.id}/attachments`)
        .set(bearer(anggota.token))
        .attach('file', Buffer.from('versi dua'), 'sama.txt');

      const daftar = await attachmentsRepo.listForTask(tugas.id);
      expect(daftar).toHaveLength(2);
      // Keduanya tetap ada — bukan versi baru yang menimpa.
      expect(daftar.every((a) => a.fileName === 'sama.txt')).toBe(true);
    });
  });
});
