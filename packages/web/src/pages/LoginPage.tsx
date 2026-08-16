import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiRoutes, type LoginResponse } from '@tasklane/shared';
import { api, ApiCallError } from '../api/client';
import { saveSession } from '../auth/session';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function masuk(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    setMengirim(true);
    try {
      const res = await api.post<LoginResponse>(ApiRoutes.login(), { email, password });
      saveSession(res.token, res.user);
      navigate('/tugas-saya');
    } catch (err) {
      // Pesannya sudah berbahasa Indonesia dan layak ditampilkan apa adanya —
      // itu bagian dari kontrak galat, bukan kebetulan.
      setGalat(err instanceof ApiCallError ? err.message : 'Gagal masuk.');
    } finally {
      setMengirim(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <form
        onSubmit={masuk}
        className="w-96 rounded-xl border border-outline-variant bg-surface-container-lowest p-lg shadow-md"
      >
        <h1 className="mb-lg font-headline-md text-headline-md text-primary">Masuk ke TaskLane</h1>

        <label className="mb-sm block">
          <span className="mb-1 block font-label-md text-label-md uppercase text-on-surface-variant">E-mail</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg border-outline-variant font-body-md text-body-md"
          />
        </label>

        <label className="mb-md block">
          <span className="mb-1 block font-label-md text-label-md uppercase text-on-surface-variant">
            Kata sandi
          </span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg border-outline-variant font-body-md text-body-md"
          />
        </label>

        {galat && (
          <p className="mb-md rounded-lg bg-error-container p-xs font-body-md text-body-md text-error">{galat}</p>
        )}

        <button
          type="submit"
          disabled={mengirim}
          className="w-full rounded-lg bg-primary py-xs font-label-md text-label-md text-on-primary transition-all hover:opacity-90 disabled:opacity-60"
        >
          {mengirim ? 'Memeriksa…' : 'Masuk'}
        </button>

        <p className="mt-md font-label-md text-label-md text-on-surface-variant">
          Akun dibuat oleh admin. Tidak ada pendaftaran mandiri.
        </p>
      </form>
    </div>
  );
}
