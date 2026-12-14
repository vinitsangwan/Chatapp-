import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import { getStore } from './db/store.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '..', '..', 'client', 'dist');

export function createApp({ corsOrigin = '*' } = {}) {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(
    cors({
      origin: corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    let storageMode = 'uninitialized';
    try {
      storageMode = getStore().mode;
    } catch {
      // ignore
    }
    res.json({
      status: 'ok',
      app: 'chatapp',
      storageMode,
      offlineReady: true,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/chats', chatRoutes);
  app.use('/api/messages', messageRoutes);

  // Serve built React frontend in offline / single-server production mode
  const indexHtml = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDistDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(indexHtml);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
