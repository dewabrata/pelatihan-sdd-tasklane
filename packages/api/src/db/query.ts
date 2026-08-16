import type pg from 'pg';
import { getPool } from './pool.js';

/**
 * Sesuatu yang bisa menjalankan kueri: pool, atau klien di dalam transaksi.
 *
 * Setiap fungsi repositori menerima ini sebagai parameter opsional, sehingga
 * fungsi yang sama bisa dipakai sendirian maupun sebagai bagian transaksi —
 * tanpa menulis dua versi.
 */
export type Db = Pick<pg.Pool, 'query'> | pg.PoolClient;

export function db(executor?: Db): Db {
  return executor ?? getPool();
}

/**
 * Menjalankan beberapa penulisan sebagai satu kesatuan.
 *
 * Dipakai untuk operasi yang menyentuh lebih dari satu tabel — mengeluarkan
 * anggota lalu memindahkan PIC seluruh tugasnya, atau menghapus tugas beserta
 * lampirannya. Tanpa ini, kegagalan di tengah meninggalkan tugas tanpa PIC atau
 * lampiran yatim, dan keduanya baru ketahuan jauh di kemudian hari.
 */
export async function withTransaction<T>(
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
