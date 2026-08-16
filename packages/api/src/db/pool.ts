import pg from 'pg';

/**
 * Satu connection pool bersama untuk seluruh proses — bukan koneksi baru per
 * permintaan. Dengan banyak pengguna, membuka koneksi per permintaan adalah
 * cara tercepat menghabiskan slot koneksi PostgreSQL.
 *
 * Kredensial tidak pernah masuk ke repo. Alamatnya dibaca dari DATABASE_URL;
 * untuk pengembangan lokal, `docker compose up -d` menyediakannya.
 */

let pool: pg.Pool | null = null;

function readDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL belum diisi. Jalankan `docker compose up -d` lalu setel ' +
        'DATABASE_URL=postgres://tasklane:tasklane@localhost:5432/tasklane',
    );
  }
  return url;
}

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: readDatabaseUrl(),
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    // Koneksi yang mati di dalam pool tidak boleh menjatuhkan proses.
    pool.on('error', (err) => {
      console.error('[tasklane-api] koneksi basis data bermasalah', err);
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
