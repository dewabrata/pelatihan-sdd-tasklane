import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { API_ERROR_STATUS, type ApiErrorCode } from '@tasklane/shared';
import { skipWithoutDatabase } from './helpers/db.js';

/**
 * Audit menyeluruh atas SETIAP rute yang terdaftar.
 *
 * Daftarnya dibaca langsung dari aplikasi Express, bukan ditulis ulang dengan
 * tangan. Rute baru yang lupa memasang penjaga akan menggagalkan berkas ini
 * dengan sendirinya — tanpa ada yang perlu mengingat untuk menambahkannya
 * ke daftar uji.
 */

const app = createApp();

interface Rute {
  method: string;
  path: string;
}

function daftarRute(): Rute[] {
  const hasil: Rute[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stack = (app as any)._router?.stack ?? [];

  for (const lapisan of stack) {
    if (!lapisan.handle?.stack) continue;
    for (const sub of lapisan.handle.stack) {
      const route = sub.route;
      if (!route) continue;
      for (const method of Object.keys(route.methods)) {
        hasil.push({ method: method.toUpperCase(), path: `/api${route.path}` });
      }
    }
  }
  return hasil;
}

/** Mengisi parameter rute dengan UUID acak yang pasti tidak ada. */
function isiParameter(path: string): string {
  return path.replace(/:[A-Za-z]+/g, '00000000-0000-4000-8000-000000000000');
}

const RUTE_PUBLIK = new Set(['POST /api/auth/login', 'GET /api/health']);

describe('audit rute', () => {
  afterAll(closePool);

  const rute = daftarRute();

  it('menemukan seluruh rute yang terdaftar', () => {
    // Kalau angkanya turun drastis, pembaca daftar di atas yang rusak — bukan
    // aplikasinya yang menyusut.
    expect(rute.length).toBeGreaterThanOrEqual(28);
  });

  it('tidak ada rute hapus folder', () => {
    const hapusFolder = rute.filter(
      (r) => r.method === 'DELETE' && /^\/api\/folders\/:[A-Za-z]+$/.test(r.path),
    );
    // Folder tidak dapat dihapus, jadi rutenya memang tidak pernah didaftarkan.
    expect(hapusFolder).toEqual([]);
  });

  describe.skipIf(skipWithoutDatabase)('setiap rute terlindungi', () => {
    it('semua rute non-publik menolak permintaan tanpa token', async () => {
      const bocor: string[] = [];

      for (const r of rute) {
        const kunci = `${r.method} ${r.path}`;
        if (RUTE_PUBLIK.has(kunci)) continue;

        const res = await request(app)
          [r.method.toLowerCase() as 'get'](isiParameter(r.path))
          .send();

        if (res.status !== 401) bocor.push(`${kunci} → ${res.status}`);
      }

      // Satu rute yang lolos tanpa autentikasi adalah lubang izin, bukan
      // kelalaian gaya. Pesannya menyebut rutenya supaya langsung ketahuan.
      expect(bocor).toEqual([]);
    });

    it('setiap kegagalan memakai bentuk ApiError yang sama', async () => {
      const menyimpang: string[] = [];

      for (const r of rute) {
        const kunci = `${r.method} ${r.path}`;
        if (RUTE_PUBLIK.has(kunci)) continue;

        const res = await request(app)
          [r.method.toLowerCase() as 'get'](isiParameter(r.path))
          .send();

        const galat = res.body?.error;
        const bentukBenar =
          galat &&
          typeof galat.code === 'string' &&
          typeof galat.message === 'string' &&
          typeof galat.requestId === 'string' &&
          'details' in galat &&
          API_ERROR_STATUS[galat.code as ApiErrorCode] === res.status;

        if (!bentukBenar) menyimpang.push(`${kunci} → ${JSON.stringify(res.body)}`);
      }

      // Satu endpoint yang mengembalikan bentuk lain adalah cacat, bukan gaya
      // berbeda — web hanya punya satu penerjemah galat.
      expect(menyimpang).toEqual([]);
    });
  });
});
