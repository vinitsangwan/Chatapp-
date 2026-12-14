import http from 'node:http';
import { env } from './config/env.js';
import { initStore } from './db/store.js';
import { ensureSeedData } from './seeds/seedData.js';
import { createApp } from './app.js';
import { attachSocketServer } from './socket/socketServer.js';

async function start() {
  const store = await initStore();
  const seedResult = await ensureSeedData();
  if (seedResult.seeded) {
    console.log(`[ChatApp] Seeded ${seedResult.userCount} offline demo accounts.`);
  }

  const corsOrigin =
    env.NODE_ENV === 'production' ? true : [env.CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'];

  const app = createApp({ corsOrigin });
  const httpServer = http.createServer(app);
  const { io, onlineUsers } = attachSocketServer(httpServer, { corsOrigin });

  app.set('io', io);
  app.set('onlineUsers', onlineUsers);

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(
      `[ChatApp Server] Running on http://localhost:${env.PORT} (storage: ${store.mode}, offline-ready)`
    );
  });
}

start().catch((err) => {
  console.error('[ChatApp Fatal]', err);
  process.exit(1);
});
