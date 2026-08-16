import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

/**
 * Memuat .env dari akar repo.
 *
 * Diimpor paling awal oleh setiap titik masuk (server, migrate, seed) dan oleh
 * setup uji. Nilai yang sudah ada di lingkungan tidak ditimpa — variabel dari
 * shell atau CI selalu menang atas berkas.
 *
 * Kredensial tidak pernah masuk repo: .env ada di .gitignore, dan yang
 * di-commit hanya .env.example.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..');

config({ path: join(repoRoot, '.env') });

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} belum diisi. Lihat .env.example untuk contohnya.`);
  }
  return value;
}
