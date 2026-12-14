import { z } from 'zod';
import { getStore } from '../db/store.js';

const accessChatSchema = z.object({
  userId: z.string().min(1),
});

const createGroupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
  userIds: z.array(z.string().min(1)).min(1),
});

const renameGroupSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(240).optional(),
});

const addMemberSchema = z.object({
  userId: z.string().min(1),
});

function isParticipant(chat, userId) {
  return chat.participants.some((p) => String(p._id || p.id) === String(userId));
}

function isAdmin(chat, userId) {
  return (chat.groupAdmins || []).some((a) => String(a._id || a.id) === String(userId));
}

function emitToUsers(io, userIds, event, payload) {
  if (!io) return;
  for (const uid of userIds) {
    io.to(`user:${uid}`).emit(event, payload);
  }
}

export async function listChats(req, res, next) {
  try {
    const chats = await getStore().listChatsForUser(req.user._id);
    res.json({ chats });
  } catch (err) {
    next(err);
  }
}

export async function accessDirectChat(req, res, next) {
  try {
    const { userId } = accessChatSchema.parse(req.body);
    if (String(userId) === String(req.user._id)) {
      return res.status(400).json({ message: 'Cannot create a direct chat with yourself' });
    }

    const store = getStore();
    const targetUser = await store.findUserById(userId);
    if (!targetUser) {
      return res.status(404).json({ message: 'Target user not found' });
    }

    const existing = await store.findDirectChat(req.user._id, userId);
    if (existing) {
      return res.json({ chat: existing, created: false });
    }

    const chat = await store.createChat({
      isGroupChat: false,
      participants: [req.user._id, userId],
      avatarColor: targetUser.avatarColor || '#00a884',
    });

    const io = req.app.get('io');
    emitToUsers(io, [req.user._id, userId], 'chat:upsert', chat);

    res.status(201).json({ chat, created: true });
  } catch (err) {
    next(err);
  }
}

export async function createGroupChat(req, res, next) {
  try {
    const parsed = createGroupSchema.parse(req.body);
    const store = getStore();
    const participantIds = [...new Set([String(req.user._id), ...parsed.userIds.map(String)])];

    if (participantIds.length < 2) {
      return res.status(400).json({ message: 'A group requires at least 2 participants' });
    }

    const chat = await store.createChat({
      chatName: parsed.name,
      description: parsed.description,
      isGroupChat: true,
      participants: participantIds,
      groupAdmins: [req.user._id],
      avatarColor: '#008069',
    });

    const systemMsg = await store.createMessage({
      chat: chat._id,
      sender: req.user._id,
      messageType: 'system',
      content: `${req.user.name} created group "${parsed.name}"`,
      deliveredTo: participantIds,
      readBy: [req.user._id],
    });

    const updatedChat = await store.findChatById(chat._id, req.user._id);
    const io = req.app.get('io');
    emitToUsers(io, participantIds, 'chat:upsert', updatedChat);
    io?.to(`chat:${chat._id}`).emit('message:new', systemMsg);

    res.status(201).json({ chat: updatedChat });
  } catch (err) {
    next(err);
  }
}

export async function updateGroupChat(req, res, next) {
  try {
    const parsed = renameGroupSchema.parse(req.body);
    const store = getStore();
    const chat = await store.findChatById(req.params.chatId, req.user._id);

    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!chat.isGroupChat) return res.status(400).json({ message: 'Not a group chat' });
    if (!isParticipant(chat, req.user._id)) {
      return res.status(403).json({ message: 'Not a member of this group' });
    }

    const updates = {};
    if (parsed.name !== undefined) updates.chatName = parsed.name;
    if (parsed.description !== undefined) updates.description = parsed.description;

    await store.updateChat(chat._id, updates);

    if (parsed.name && parsed.name !== chat.chatName) {
      const sysMsg = await store.createMessage({
        chat: chat._id,
        sender: req.user._id,
        messageType: 'system',
        content: `${req.user.name} changed the group subject to "${parsed.name}"`,
      });
      req.app.get('io')?.to(`chat:${chat._id}`).emit('message:new', sysMsg);
    }

    const updated = await store.findChatById(chat._id, req.user._id);
    const participantIds = updated.participants.map((p) => p._id);
    emitToUsers(req.app.get('io'), participantIds, 'chat:upsert', updated);

    res.json({ chat: updated });
  } catch (err) {
    next(err);
  }
}

export async function addGroupMember(req, res, next) {
  try {
    const { userId } = addMemberSchema.parse(req.body);
    const store = getStore();
    const chat = await store.findChatById(req.params.chatId, req.user._id);

    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!chat.isGroupChat) return res.status(400).json({ message: 'Not a group chat' });
    if (!isAdmin(chat, req.user._id)) {
      return res.status(403).json({ message: 'Only group admins can add members' });
    }

    const target = await store.findUserById(userId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    if (isParticipant(chat, userId)) {
      return res.status(400).json({ message: 'User is already in the group' });
    }

    const nextParticipants = [...chat.participants.map((p) => p._id), String(userId)];
    await store.updateChat(chat._id, { participants: nextParticipants });

    const sysMsg = await store.createMessage({
      chat: chat._id,
      sender: req.user._id,
      messageType: 'system',
      content: `${req.user.name} added ${target.name}`,
    });

    const updated = await store.findChatById(chat._id, req.user._id);
    const io = req.app.get('io');
    emitToUsers(io, nextParticipants, 'chat:upsert', updated);
    io?.to(`chat:${chat._id}`).emit('message:new', sysMsg);

    res.json({ chat: updated });
  } catch (err) {
    next(err);
  }
}

export async function removeGroupMember(req, res, next) {
  try {
    const targetUserId = String(req.params.userId);
    const store = getStore();
    const chat = await store.findChatById(req.params.chatId, req.user._id);

    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!chat.isGroupChat) return res.status(400).json({ message: 'Not a group chat' });

    const isSelfLeave = targetUserId === String(req.user._id);
    if (!isSelfLeave && !isAdmin(chat, req.user._id)) {
      return res.status(403).json({ message: 'Only group admins can remove other members' });
    }
    if (!isParticipant(chat, targetUserId)) {
      return res.status(404).json({ message: 'User is not a member of this group' });
    }

    const targetUser = await store.findUserById(targetUserId);
    const nextParticipants = chat.participants
      .map((p) => p._id)
      .filter((id) => id !== targetUserId);
    let nextAdmins = chat.groupAdmins.map((a) => a._id).filter((id) => id !== targetUserId);
    if (nextAdmins.length === 0 && nextParticipants.length > 0) {
      nextAdmins = [nextParticipants[0]];
    }

    await store.updateChat(chat._id, {
      participants: nextParticipants,
      groupAdmins: nextAdmins,
    });

    const sysMsg = await store.createMessage({
      chat: chat._id,
      sender: req.user._id,
      messageType: 'system',
      content: isSelfLeave
        ? `${req.user.name} left the group`
        : `${req.user.name} removed ${targetUser?.name || 'member'}`,
    });

    const updated = await store.findChatById(chat._id, req.user._id);
    const io = req.app.get('io');
    emitToUsers(io, nextParticipants, 'chat:upsert', updated);
    io?.to(`user:${targetUserId}`).emit('chat:removed', { chatId: chat._id });
    io?.to(`chat:${chat._id}`).emit('message:new', sysMsg);

    res.json({ chat: updated });
  } catch (err) {
    next(err);
  }
}

export async function markChatRead(req, res, next) {
  try {
    const store = getStore();
    const chat = await store.findChatById(req.params.chatId, req.user._id);
    if (!chat) return res.status(404).json({ message: 'Chat not found' });
    if (!isParticipant(chat, req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const messageIds = await store.markChatMessagesRead(chat._id, req.user._id);
    if (messageIds.length > 0) {
      req.app.get('io')?.to(`chat:${chat._id}`).emit('messages:read', {
        chatId: chat._id,
        userId: req.user._id,
        messageIds,
      });
    }

    res.json({ chatId: chat._id, readMessageIds: messageIds });
  } catch (err) {
    next(err);
  }
}
