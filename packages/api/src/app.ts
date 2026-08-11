import express from 'express';
import cors from 'cors';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Satu-satunya endpoint yang sudah ada.
  // Sisanya Anda bangun di Sesi 4, diturunkan dari design.md dan tasks.md.
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0' });
  });

  return app;
}
