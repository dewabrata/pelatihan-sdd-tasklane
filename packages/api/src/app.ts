import express from 'express';
import cors from 'cors';
import type { Task } from '@tasklane/shared';
import { CURRENT_USER_ID, folders, nextTaskId, tasks, users } from './store.js';
import {
  AppError,
  validasiAksesFolder,
  validasiAssignee,
  validasiDeadline,
  validasiJudul,
  validasiStatus,
} from './validation.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0' });
  });

  app.get('/api/users', (_req, res) => {
    res.json(users);
  });

  app.get('/api/folders', (_req, res) => {
    res.json(
      folders.filter(
        (f) => f.type === 'shared' || f.ownerId === CURRENT_USER_ID
      )
    );
  });

  app.get('/api/folders/:id/tasks', (req, res, next) => {
    try {
      validasiAksesFolder(req.params.id, CURRENT_USER_ID);
      res.json(tasks.filter((t) => t.folderId === req.params.id));
    } catch (e) {
      next(e);
    }
  });

  app.post('/api/tasks', (req, res, next) => {
    try {
      const { folderId, title, description, assigneeId, deadline, status } =
        req.body ?? {};
      validasiAksesFolder(folderId, CURRENT_USER_ID);
      const sekarang = new Date().toISOString();
      const task: Task = {
        id: nextTaskId(),
        folderId,
        title: validasiJudul(title),
        description: typeof description === 'string' ? description : null,
        assigneeId: validasiAssignee(assigneeId),
        deadline: validasiDeadline(deadline),
        status: status === undefined ? 'todo' : validasiStatus(status),
        createdAt: sekarang,
        updatedAt: sekarang,
      };
      tasks.push(task);
      res.status(201).json(task);
    } catch (e) {
      next(e);
    }
  });

  app.patch('/api/tasks/:id', (req, res, next) => {
    try {
      const task = tasks.find((t) => t.id === req.params.id);
      if (!task) throw new AppError('NOT_FOUND', 'task tidak ditemukan', 404);

      const b = req.body ?? {};
      if (b.folderId !== undefined) {
        validasiAksesFolder(b.folderId, CURRENT_USER_ID);
        task.folderId = b.folderId;
      }
      if (b.title !== undefined) task.title = validasiJudul(b.title);
      if (b.description !== undefined)
        task.description =
          typeof b.description === 'string' ? b.description : null;
      if (b.assigneeId !== undefined)
        task.assigneeId = validasiAssignee(b.assigneeId);
      if (b.deadline !== undefined)
        task.deadline = validasiDeadline(b.deadline);
      if (b.status !== undefined) task.status = validasiStatus(b.status);

      task.updatedAt = new Date().toISOString();
      res.json(task);
    } catch (e) {
      next(e);
    }
  });

  app.delete('/api/tasks/:id', (req, res, next) => {
    try {
      const i = tasks.findIndex((t) => t.id === req.params.id);
      if (i === -1) throw new AppError('NOT_FOUND', 'task tidak ditemukan', 404);
      tasks.splice(i, 1);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  // Bentuk error seragam untuk semua endpoint, sesuai design.md
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof AppError) {
        res.status(err.status).json({
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        error: { code: 'VALIDATION_ERROR', message: 'kesalahan tak terduga' },
      });
    }
  );

  return app;
}
