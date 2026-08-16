import express from 'express';
import cors from 'cors';
import { attachRequestId, errorHandler, notFoundHandler } from './http/error-handler.js';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { folderRoutes } from './routes/folders.js';
import { taskRoutes } from './routes/tasks.js';
import { boardRoutes } from './routes/board.js';
import { attachmentRoutes } from './routes/attachments.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(attachRequestId);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0' });
  });

  app.use('/api', authRoutes);
  app.use('/api', userRoutes);
  app.use('/api', folderRoutes);
  app.use('/api', boardRoutes);
  app.use('/api', taskRoutes);
  app.use('/api', attachmentRoutes);

  // Perhatikan yang tidak ada di atas: DELETE /api/folders/:folderId.
  // Rutenya memang tidak pernah didaftarkan, jadi permintaan penghapusan folder
  // jatuh ke notFoundHandler — 404, bukan 405.
  app.use(notFoundHandler);

  // Terakhir, selalu. Setiap kegagalan dari setiap endpoint keluar lewat sini
  // dalam bentuk ApiError yang sama.
  app.use(errorHandler);

  return app;
}
