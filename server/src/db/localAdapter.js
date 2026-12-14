import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

function createObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function sanitizeUser(user, includePassword = false) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  const base = {
    _id: rest._id,
    id: rest._id,
    name: rest.name,
    email: rest.email,
    phone: rest.phone || '',
    about: rest.about || '',
    avatarColor: rest.avatarColor || '#00a884',
    lastSeen: rest.lastSeen,
    createdAt: rest.createdAt,
    updatedAt: rest.updatedAt,
  };
  return includePassword ? { ...base, passwordHash } : base;
}

export class LocalFileAdapter {
  constructor(filePath) {
    this.filePath = filePath;
    this.mode = 'local-file';
    this.data = { users: [], chats: [], messages: [] };
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        chats: Array.isArray(parsed.chats) ? parsed.chats : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      };
    } catch (err) {
      if (err.code === 'ENOENT') {
        await this.persist();
      } else {
        throw err;
      }
    }
  }

  async persist() {
    const payload = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.then(async () => {
      const tmpPath = `${this.filePath}.tmp`;
      await fs.writeFile(tmpPath, payload, 'utf8');
      await fs.rename(tmpPath, this.filePath);
    });
    return this.writeQueue;
  }

  async close() {
    await this.writeQueue;
  }

  async reset() {
    this.data = { users: [], chats: [], messages: [] };
    await this.persist();
  }

  async countUsers() {
    return this.data.users.length;
  }

  async findUserByEmail(email, includePassword = false) {
    const target = String(email).trim().toLowerCase();
    const user = this.data.users.find((u) => u.email === target);
    return sanitizeUser(user, includePassword);
  }

  async findUserById(id, includePassword = false) {
    const user = this.data.users.find((u) => u._id === String(id));
    return sanitizeUser(user, includePassword);
  }

  async searchUsers(query, excludeUserId) {
    const q = String(query || '').trim().toLowerCase();
    return this.data.users
      .filter((u) => {
        if (excludeUserId && u._id === String(excludeUserId)) return false;
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.phone && u.phone.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => sanitizeUser(u, false));
  }

  async createUser({ name, email, phone = '', passwordHash, about, avatarColor }) {
    const now = new Date().toISOString();
    const normalizedEmail = String(email).trim().toLowerCase();
    if (this.data.users.some((u) => u.email === normalizedEmail)) {
      const error = new Error('Email already registered');
      error.statusCode = 409;
      throw error;
    }
    const user = {
      _id: createObjectId(),
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone || '').trim(),
      passwordHash,
      about: about || 'Hey there! I am using ChatApp offline.',
      avatarColor: avatarColor || '#00a884',
      lastSeen: now,
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(user);
    await this.persist();
    return sanitizeUser(user, false);
  }

  async updateUser(id, updates) {
    const idx = this.data.users.findIndex((u) => u._id === String(id));
    if (idx === -1) return null;
    this.data.users[idx] = {
      ...this.data.users[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await this.persist();
    return sanitizeUser(this.data.users[idx], false);
  }

  _populateMessage(msg) {
    if (!msg) return null;
    const sender = this.data.users.find((u) => u._id === msg.sender);
    const replyRaw = msg.replyTo
      ? this.data.messages.find((m) => m._id === msg.replyTo)
      : null;
    const replySender = replyRaw
      ? this.data.users.find((u) => u._id === replyRaw.sender)
      : null;

    return {
      ...msg,
      id: msg._id,
      sender: sender ? sanitizeUser(sender, false) : { _id: msg.sender, id: msg.sender, name: 'Unknown', avatarColor: '#667781' },
      replyTo: replyRaw
        ? {
            _id: replyRaw._id,
            id: replyRaw._id,
            content: replyRaw.deletedForAll ? 'This message was deleted' : replyRaw.content,
            messageType: replyRaw.messageType,
            deletedForAll: replyRaw.deletedForAll,
            sender: replySender ? sanitizeUser(replySender, false) : { _id: replyRaw.sender, id: replyRaw.sender, name: 'Unknown' },
          }
        : null,
    };
  }

  _populateChat(chat, currentUserId = null) {
    if (!chat) return null;
    const participants = chat.participants
      .map((pid) => sanitizeUser(this.data.users.find((u) => u._id === pid), false))
      .filter(Boolean);
    const groupAdmins = (chat.groupAdmins || [])
      .map((aid) => sanitizeUser(this.data.users.find((u) => u._id === aid), false))
      .filter(Boolean);
    const latestRaw = chat.latestMessage
      ? this.data.messages.find((m) => m._id === chat.latestMessage)
      : null;

    let unreadCount = 0;
    if (currentUserId) {
      const uid = String(currentUserId);
      unreadCount = this.data.messages.filter(
        (m) =>
          m.chat === chat._id &&
          m.sender !== uid &&
          m.messageType !== 'system' &&
          !(m.readBy || []).includes(uid)
      ).length;
    }

    return {
      ...chat,
      id: chat._id,
      participants,
      groupAdmins,
      latestMessage: latestRaw ? this._populateMessage(latestRaw) : null,
      unreadCount,
    };
  }

  async findDirectChat(userIdA, userIdB) {
    const a = String(userIdA);
    const b = String(userIdB);
    const chat = this.data.chats.find(
      (c) =>
        !c.isGroupChat &&
        c.participants.length === 2 &&
        c.participants.includes(a) &&
        c.participants.includes(b)
    );
    return chat ? this._populateChat(chat, a) : null;
  }

  async findChatById(chatId, currentUserId = null) {
    const chat = this.data.chats.find((c) => c._id === String(chatId));
    return chat ? this._populateChat(chat, currentUserId) : null;
  }

  async listChatsForUser(userId) {
    const uid = String(userId);
    return this.data.chats
      .filter((c) => c.participants.includes(uid))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((c) => this._populateChat(c, uid));
  }

  async createChat({
    chatName = '',
    description = '',
    isGroupChat = false,
    participants,
    groupAdmins = [],
    avatarColor = '#00a884',
  }) {
    const now = new Date().toISOString();
    const chat = {
      _id: createObjectId(),
      chatName: String(chatName || '').trim(),
      description: String(description || '').trim(),
      isGroupChat: Boolean(isGroupChat),
      participants: [...new Set(participants.map(String))],
      groupAdmins: [...new Set(groupAdmins.map(String))],
      avatarColor,
      latestMessage: null,
      createdAt: now,
      updatedAt: now,
    };
    this.data.chats.push(chat);
    await this.persist();
    return this._populateChat(chat);
  }

  async updateChat(chatId, updates) {
    const idx = this.data.chats.findIndex((c) => c._id === String(chatId));
    if (idx === -1) return null;
    this.data.chats[idx] = {
      ...this.data.chats[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await this.persist();
    return this._populateChat(this.data.chats[idx]);
  }

  async findMessageByClientTempId(senderId, clientTempId) {
    if (!clientTempId) return null;
    const msg = this.data.messages.find(
      (m) => m.sender === String(senderId) && m.clientTempId === String(clientTempId)
    );
    return msg ? this._populateMessage(msg) : null;
  }

  async findMessageById(messageId) {
    const msg = this.data.messages.find((m) => m._id === String(messageId));
    return msg ? this._populateMessage(msg) : null;
  }

  async listMessages(chatId, { limit = 100 } = {}) {
    const messages = this.data.messages
      .filter((m) => m.chat === String(chatId))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const sliced = limit > 0 ? messages.slice(-limit) : messages;
    return sliced.map((m) => this._populateMessage(m));
  }

  async createMessage({
    chat,
    sender,
    content = '',
    messageType = 'text',
    attachment = null,
    replyTo = null,
    deliveredTo = [],
    readBy = [],
    clientTempId = null,
    createdAt = null,
  }) {
    const now = createdAt || new Date().toISOString();
    const message = {
      _id: createObjectId(),
      chat: String(chat),
      sender: String(sender),
      content: String(content || ''),
      messageType,
      attachment: attachment || null,
      replyTo: replyTo ? String(replyTo) : null,
      deliveredTo: [...new Set([String(sender), ...deliveredTo.map(String)])],
      readBy: [...new Set([String(sender), ...readBy.map(String)])],
      reactions: [],
      deletedForAll: false,
      clientTempId: clientTempId ? String(clientTempId) : null,
      createdAt: now,
      updatedAt: now,
    };
    this.data.messages.push(message);

    const chatIdx = this.data.chats.findIndex((c) => c._id === String(chat));
    if (chatIdx !== -1) {
      this.data.chats[chatIdx].latestMessage = message._id;
      this.data.chats[chatIdx].updatedAt = now;
    }

    await this.persist();
    return this._populateMessage(message);
  }

  async markChatMessagesDelivered(userId, chatIds) {
    const uid = String(userId);
    const idSet = new Set(chatIds.map(String));
    const updatedByChat = new Map();
    let changed = false;

    for (const msg of this.data.messages) {
      if (idSet.has(msg.chat) && msg.sender !== uid && !msg.deliveredTo.includes(uid)) {
        msg.deliveredTo.push(uid);
        msg.updatedAt = new Date().toISOString();
        changed = true;
        if (!updatedByChat.has(msg.chat)) updatedByChat.set(msg.chat, []);
        updatedByChat.get(msg.chat).push(msg._id);
      }
    }

    if (changed) await this.persist();
    return updatedByChat;
  }

  async markChatMessagesRead(chatId, userId) {
    const cid = String(chatId);
    const uid = String(userId);
    const messageIds = [];
    let changed = false;

    for (const msg of this.data.messages) {
      if (msg.chat === cid && msg.sender !== uid) {
        let updated = false;
        if (!msg.deliveredTo.includes(uid)) {
          msg.deliveredTo.push(uid);
          updated = true;
        }
        if (!msg.readBy.includes(uid)) {
          msg.readBy.push(uid);
          updated = true;
        }
        if (updated) {
          msg.updatedAt = new Date().toISOString();
          messageIds.push(msg._id);
          changed = true;
        }
      }
    }

    if (changed) await this.persist();
    return messageIds;
  }

  async toggleReaction(messageId, userId, emoji) {
    const idx = this.data.messages.findIndex((m) => m._id === String(messageId));
    if (idx === -1) return null;
    const msg = this.data.messages[idx];
    const uid = String(userId);
    const existingIdx = (msg.reactions || []).findIndex(
      (r) => r.user === uid && r.emoji === emoji
    );
    if (existingIdx !== -1) {
      msg.reactions.splice(existingIdx, 1);
    } else {
      msg.reactions = (msg.reactions || []).filter((r) => r.user !== uid);
      msg.reactions.push({ user: uid, emoji });
    }
    msg.updatedAt = new Date().toISOString();
    await this.persist();
    return this._populateMessage(msg);
  }

  async softDeleteMessage(messageId) {
    const idx = this.data.messages.findIndex((m) => m._id === String(messageId));
    if (idx === -1) return null;
    this.data.messages[idx].deletedForAll = true;
    this.data.messages[idx].content = 'This message was deleted';
    this.data.messages[idx].attachment = null;
    this.data.messages[idx].updatedAt = new Date().toISOString();
    await this.persist();
    return this._populateMessage(this.data.messages[idx]);
  }
}
