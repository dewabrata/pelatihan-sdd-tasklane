import '../env.js';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool, closePool } from './pool.js';

/**
 * Menjalankan migrasi yang belum pernah dijalankan.
 *
 * Dipanggil sebagai perintah tersendiri (`npm run migrate`), BUKAN otomatis
 * saat server start. Penerapan skema di produksi harus tetap merupakan langkah
 * yang disengaja — bukan efek samping dari menyalakan ulang proses.
 */

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), '../../migrations');

async function ensureMigrationTable(): Promise<void> {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `);
}

async function appliedMigrations(): Promise<Set<string>> {
  const { rows } = await getPool().query<{ name: string }>(
    'SELECT name FROM schema_migrations',
  );
  return new Set(rows.map((row) => row.name));
}

export async function migrate(): Promise<string[]> {
  await ensureMigrationTable();
  const done = await appliedMigrations();

  const files = (await readdir(migrationsDir))
    .filter((name) => name.endsWith('.sql'))
    .sort();

  const applied: string[] = [];

  for (const file of files) {
    if (done.has(file)) continue;

    const sql = await readFile(join(migrationsDir, file), 'utf8');
    const client = await getPool().connect();

    // Satu migrasi = satu transaksi. Migrasi yang gagal di tengah tidak
    // meninggalkan skema setengah jadi yang harus dibereskan dengan tangan.
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied.push(file);
      console.log(`[migrate] ${file} diterapkan`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migrasi ${file} gagal: ${(err as Error).message}`);
    } finally {
      client.release();
    }
  }

  if (applied.length === 0) console.log('[migrate] tidak ada migrasi baru');
  return applied;
}

// Dijalankan langsung sebagai perintah.
migrate()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err: Error) => {
    console.error(`[migrate] ${err.message}`);
    await closePool();
    process.exit(1);
  });
