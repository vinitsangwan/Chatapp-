import { z } from 'zod';
import { getStore } from '../db/store.js';

const sendMessageSchema = z.object({
  chatId: z.string().min(1),
  content: z.string().max(4000).optional().default(''),
  messageType: z.enum(['text', 'attachment']).optional().default('text'),
  attachment: z
    .object({
      name: z.string().max(200),
      mimeType: z.string().max(120),
      size: z.number().max(2 * 1024 * 1024),
      dataUrl: z.string().max(3 * 1024 * 1024),
    })
    .nullable()
    .optional(),
  replyTo: z.string().nullable().optional(),
  clientTempId: z.string().max(100).nullable().optional(),
});

const reactSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

function isParticipant(chat, userId) {
  return chat.participants.some((p) => String(p._id || p.id) === String(userId));
}

export async function listMessages(req, res, next) {
  try {
    const store = getStore();
    const chat = await store.findChatById(req.params.chatId, req.user._id);
    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!isParticipant(chat, req.user._id)) {
      return res.status(403).json({ message: 'Not a participant in this chat' });
    }

    const limit = Number(req.query.limit || 200);
    const messages = await store.listMessages(chat._id, { limit });
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const parsed = sendMessageSchema.parse(req.body);
    if (!parsed.content.trim() && !parsed.attachment) {
      return res.status(400).json({ message: 'Message content or attachment is required' });
    }

    const store = getStore();
    const chat = await store.findChatById(parsed.chatId, req.user._id);
    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!isParticipant(chat, req.user._id)) {
      return res.status(403).json({ message: 'Not a participant in this chat' });
    }

    // Idempotent offline sync: return existing message if clientTempId was already persisted
    if (parsed.clientTempId) {
      const existing = await store.findMessageByClientTempId(req.user._id, parsed.clientTempId);
      if (existing) {
        return res.json({ message: existing, deduplicated: true });
      }
    }

    const io = req.app.get('io');
    const onlineUsers = req.app.get('onlineUsers');
    const deliveredTo = [req.user._id];
    if (onlineUsers) {
      for (const p of chat.participants) {
        if (onlineUsers.has(String(p._id))) {
          deliveredTo.push(String(p._id));
        }
      }
    }

    const message = await store.createMessage({
      chat: chat._id,
      sender: req.user._id,
      content: parsed.content.trim(),
      messageType: parsed.attachment ? 'attachment' : parsed.messageType,
      attachment: parsed.attachment || null,
      replyTo: parsed.replyTo || null,
      deliveredTo,
      readBy: [req.user._id],
      clientTempId: parsed.clientTempId || null,
    });

    if (io) {
      io.to(`chat:${chat._id}`).emit('message:new', message);
      for (const p of chat.participants) {
        const pid = String(p._id);
        const populatedChat = await store.findChatById(chat._id, pid);
        io.to(`user:${pid}`).emit('chat:upsert', populatedChat);
      }
    }

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

export async function reactToMessage(req, res, next) {
  try {
    const { emoji } = reactSchema.parse(req.body);
    const store = getStore();
    const existing = await store.findMessageById(req.params.messageId);
    if (!existing) return res.status(404).json({ message: 'Message not found' });

    const chat = await store.findChatById(existing.chat, req.user._id);
    if (!chat || !isParticipant(chat, req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const updated = await store.toggleReaction(existing._id, req.user._id, emoji);
    req.app.get('io')?.to(`chat:${chat._id}`).emit('message:updated', updated);
    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteMessage(req, res, next) {
  try {
    const store = getStore();
    const existing = await store.findMessageById(req.params.messageId);
    if (!existing) return res.status(404).json({ message: 'Message not found' });

    if (String(existing.sender._id || existing.sender.id) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Only the sender can delete this message' });
    }

    const updated = await store.softDeleteMessage(existing._id);
    const io = req.app.get('io');
    io?.to(`chat:${existing.chat}`).emit('message:updated', updated);
    const chat = await store.findChatById(existing.chat, req.user._id);
    if (io && chat) {
      for (const p of chat.participants) {
        const pid = String(p._id);
        const populatedChat = await store.findChatById(chat._id, pid);
        io.to(`user:${pid}`).emit('chat:upsert', populatedChat);
      }
    }

    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
}
