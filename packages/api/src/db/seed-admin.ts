import '../env.js';
import { MIN_PASSWORD_LENGTH } from '@tasklane/shared';
import { hashPassword } from '../auth/password.js';
import { closePool } from './pool.js';
import * as usersRepo from '../repo/users.js';

/**
 * Membuat akun admin pertama.
 *
 * Tanpa ini sistem tidak bisa dipakai sama sekali: akun hanya dibuat admin,
 * dan tidak ada pendaftaran mandiri — jadi tanpa admin pertama tidak ada
 * seorang pun yang bisa masuk.
 *
 *   ADMIN_EMAIL=admin@contoh.id ADMIN_NAME="Admin" ADMIN_PASSWORD=rahasia123 \
 *     npm run seed:admin --workspace packages/api
 */
async function seedAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const name = process.env.ADMIN_NAME ?? 'Admin';
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD minimal ${MIN_PASSWORD_LENGTH} karakter.`);
  }

  if (await usersRepo.emailExists(email)) {
    console.log(`[seed] ${email} sudah ada — tidak ada yang diubah`);
    return;
  }

  const user = await usersRepo.create({
    email,
    name,
    role: 'admin',
    passwordHash: await hashPassword(password),
  });
  console.log(`[seed] admin dibuat: ${user.email}`);
}

seedAdmin()
  .then(() => closePool())
  .then(() => process.exit(0))
  .catch(async (err: Error) => {
    console.error(`[seed] ${err.message}`);
    await closePool();
    process.exit(1);
  });
