import { Server } from 'socket.io';
import { verifyToken } from '../middleware/auth.js';
import { getStore } from '../db/store.js';

export function attachSocketServer(httpServer, { corsOrigin } = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin || '*',
      credentials: true,
    },
  });

  // Map<userId, Set<socketId>>
  const onlineUsers = new Map();

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyToken(token);
      const user = await getStore().findUserById(decoded.sub);
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid authentication token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    const store = getStore();
    const userChats = await store.listChatsForUser(userId);
    const chatIds = userChats.map((c) => c._id);

    for (const cid of chatIds) {
      socket.join(`chat:${cid}`);
    }

    // Mark offline messages as delivered when user comes back online
    if (chatIds.length > 0) {
      const deliveredByChat = await store.markChatMessagesDelivered(userId, chatIds);
      for (const [cid, messageIds] of deliveredByChat.entries()) {
        io.to(`chat:${cid}`).emit('messages:delivered', {
          chatId: cid,
          userId,
          messageIds,
        });
      }
    }

    io.emit('presence:list', Array.from(onlineUsers.keys()));

    socket.on('chat:join', (chatId) => {
      if (chatId) socket.join(`chat:${chatId}`);
    });

    socket.on('typing:start', ({ chatId }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('typing:update', {
        chatId,
        userId,
        userName: socket.user.name,
        isTyping: true,
      });
    });

    socket.on('typing:stop', ({ chatId }) => {
      if (!chatId) return;
      socket.to(`chat:${chatId}`).emit('typing:update', {
        chatId,
        userId,
        userName: socket.user.name,
        isTyping: false,
      });
    });

    socket.on('chat:read', async ({ chatId }) => {
      if (!chatId) return;
      const messageIds = await store.markChatMessagesRead(chatId, userId);
      if (messageIds.length > 0) {
        io.to(`chat:${chatId}`).emit('messages:read', {
          chatId,
          userId,
          messageIds,
        });
      }
    });

    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          const now = new Date().toISOString();
          await store.updateUser(userId, { lastSeen: now });
          io.emit('presence:offline', { userId, lastSeen: now });
        }
      }
      io.emit('presence:list', Array.from(onlineUsers.keys()));
    });
  });

  return { io, onlineUsers };
}
