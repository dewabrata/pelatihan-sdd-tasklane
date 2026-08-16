import bcrypt from 'bcrypt';

/**
 * Hashing kata sandi. Pilihan yang membosankan, dan itu memang tujuannya:
 * tidak pernah menulis fungsi hash sendiri, tidak pernah menyimpan kata sandi
 * apa adanya.
 */

const ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
