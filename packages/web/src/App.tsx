import { useEffect, useState } from 'react';

// Halaman ini sengaja masih kosong.
// Papan Kanban Anda bangun sendiri di Sesi 4 (Materi S1.4).

export function App() {
  const [api, setApi] = useState<string>('memeriksa...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setApi(`terhubung (versi ${d.version})`))
      .catch(() => setApi('tidak terhubung — jalankan npm run dev:api'));
  }, []);

  return (
    <main>
      <h1>tasklane</h1>
      <p className="muted">Repo latihan Spec-Driven Development</p>
      <p>
        Status API: <strong>{api}</strong>
      </p>
      <hr />
      <p className="muted">
        Papan Kanban belum ada. Anda yang membangunnya di Sesi 4, diturunkan
        dari design.md dan tasks.md.
      </p>
    </main>
  );
}
