import { Navigate } from 'react-router-dom';
import { readToken } from '../auth/session';

/**
 * Penjaga rute di sisi klien.
 *
 * Ini BUKAN pengaman — server tetap satu-satunya yang menolak, dan setiap rute
 * API memeriksa izinnya sendiri. Gunanya hanya supaya pengguna yang belum masuk
 * tidak melihat halaman kosong lalu bertanya-tanya kenapa.
 *
 * Menyembunyikan halaman di sini tidak mengamankan apa pun. Kalau suatu saat
 * ada yang tergoda memindahkan pemeriksaan izin ke berkas ini, jawabannya
 * tidak.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  return readToken() ? <>{children}</> : <Navigate to="/masuk" replace />;
}
