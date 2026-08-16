import { useCallback, useEffect, useState } from 'react';
import { ApiCallError } from '../api/client';

/**
 * Memuat data sekali saat halaman dibuka, dengan tiga keadaan yang harus
 * ditangani setiap tampilan: sedang memuat, gagal memuat, dan berhasil.
 *
 * Papan memang tidak menyegarkan sendiri, jadi tidak ada polling di sini —
 * lihat design.md Keputusan 10.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);

  const jalankan = useCallback(() => {
    setMemuat(true);
    setGalat(null);
    fn()
      .then(setData)
      .catch((err: unknown) => {
        setGalat(err instanceof ApiCallError ? err.message : 'Gagal memuat data.');
      })
      .finally(() => setMemuat(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(jalankan, [jalankan]);

  return { data, setData, galat, memuat, muatUlang: jalankan };
}
