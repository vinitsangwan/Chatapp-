import mongoose from 'mongoose';
import { UserModel } from '../models/User.js';
import { ChatModel } from '../models/Chat.js';
import { MessageModel } from '../models/Message.js';

function toPlainUser(doc, includePassword = false) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = String(obj._id);
  const res = {
    _id: id,
    id,
    name: obj.name,
    email: obj.email,
    phone: obj.phone || '',
    about: obj.about || '',
    avatarColor: obj.avatarColor || '#00a884',
    lastSeen: obj.lastSeen,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
  if (includePassword) res.passwordHash = obj.passwordHash;
  return res;
}

function toPlainMessage(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = String(obj._id);
  const sender =
    obj.sender && typeof obj.sender === 'object' && obj.sender._id
      ? toPlainUser(obj.sender)
      : { _id: String(obj.sender), id: String(obj.sender), name: 'Unknown', avatarColor: '#667781' };

  let replyTo = null;
  if (obj.replyTo && typeof obj.replyTo === 'object' && obj.replyTo._id) {
    replyTo = {
      _id: String(obj.replyTo._id),
      id: String(obj.replyTo._id),
      content: obj.replyTo.deletedForAll ? 'This message was deleted' : obj.replyTo.content,
      messageType: obj.replyTo.messageType,
      deletedForAll: Boolean(obj.replyTo.deletedForAll),
      sender:
        obj.replyTo.sender && typeof obj.replyTo.sender === 'object'
          ? toPlainUser(obj.replyTo.sender)
          : { _id: String(obj.replyTo.sender), id: String(obj.replyTo.sender), name: 'Unknown' },
    };
  }

  return {
    _id: id,
    id,
    chat: String(obj.chat),
    sender,
    content: obj.content || '',
    messageType: obj.messageType || 'text',
    attachment: obj.attachment || null,
    replyTo,
    deliveredTo: (obj.deliveredTo || []).map(String),
    readBy: (obj.readBy || []).map(String),
    reactions: (obj.reactions || []).map((r) => ({ emoji: r.emoji, user: String(r.user) })),
    deletedForAll: Boolean(obj.deletedForAll),
    clientTempId: obj.clientTempId || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

function toPlainChat(doc, unreadCount = 0) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = String(obj._id);
  return {
    _id: id,
    id,
    chatName: obj.chatName || '',
    description: obj.description || '',
    isGroupChat: Boolean(obj.isGroupChat),
    participants: (obj.participants || []).map((u) => toPlainUser(u)),
    groupAdmins: (obj.groupAdmins || []).map((u) => toPlainUser(u)),
    avatarColor: obj.avatarColor || '#00a884',
    latestMessage: obj.latestMessage ? toPlainMessage(obj.latestMessage) : null,
    unreadCount,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

const MESSAGE_POPULATE = [
  { path: 'sender', select: '-passwordHash' },
  {
    path: 'replyTo',
    populate: { path: 'sender', select: '-passwordHash' },
  },
];

const CHAT_POPULATE = [
  { path: 'participants', select: '-passwordHash' },
  { path: 'groupAdmins', select: '-passwordHash' },
  {
    path: 'latestMessage',
    populate: MESSAGE_POPULATE,
  },
];

export class MongoAdapter {
  constructor(uri) {
    this.uri = uri;
    this.mode = 'mongodb';
  }

  async init() {
    mongoose.set('strictQuery', true);
    await mongoose.connect(this.uri, {
      serverSelectionTimeoutMS: 1800,
      connectTimeoutMS: 1800,
    });
  }

  async close() {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }

  async reset() {
    await Promise.all([
      UserModel.deleteMany({}),
      ChatModel.deleteMany({}),
      MessageModel.deleteMany({}),
    ]);
  }

  async countUsers() {
    return UserModel.countDocuments();
  }

  async findUserByEmail(email, includePassword = false) {
    const doc = await UserModel.findOne({ email: String(email).trim().toLowerCase() });
    return toPlainUser(doc, includePassword);
  }

  async findUserById(id, includePassword = false) {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await UserModel.findById(id);
    return toPlainUser(doc, includePassword);
  }

  async searchUsers(query, excludeUserId) {
    const filter = {};
    if (excludeUserId && mongoose.isValidObjectId(excludeUserId)) {
      filter._id = { $ne: excludeUserId };
    }
    const q = String(query || '').trim();
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }
    const docs = await UserModel.find(filter).sort({ name: 1 });
    return docs.map((d) => toPlainUser(d, false));
  }

  async createUser({ name, email, phone = '', passwordHash, about, avatarColor }) {
    try {
      const doc = await UserModel.create({
        name,
        email: String(email).trim().toLowerCase(),
        phone,
        passwordHash,
        about,
        avatarColor,
      });
      return toPlainUser(doc, false);
    } catch (err) {
      if (err.code === 11000) {
        const error = new Error('Email already registered');
        error.statusCode = 409;
        throw error;
      }
      throw err;
    }
  }

  async updateUser(id, updates) {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await UserModel.findByIdAndUpdate(id, updates, { new: true });
    return toPlainUser(doc, false);
  }

  async findDirectChat(userIdA, userIdB) {
    const doc = await ChatModel.findOne({
      isGroupChat: false,
      participants: { $all: [userIdA, userIdB], $size: 2 },
    }).populate(CHAT_POPULATE);
    if (!doc) return null;
    const unreadCount = await this._countUnread(doc._id, userIdA);
    return toPlainChat(doc, unreadCount);
  }

  async findChatById(chatId, currentUserId = null) {
    if (!mongoose.isValidObjectId(chatId)) return null;
    const doc = await ChatModel.findById(chatId).populate(CHAT_POPULATE);
    if (!doc) return null;
    const unreadCount = currentUserId ? await this._countUnread(doc._id, currentUserId) : 0;
    return toPlainChat(doc, unreadCount);
  }

  async _countUnread(chatId, userId) {
    return MessageModel.countDocuments({
      chat: chatId,
      sender: { $ne: userId },
      messageType: { $ne: 'system' },
      readBy: { $ne: userId },
    });
  }

  async listChatsForUser(userId) {
    const docs = await ChatModel.find({ participants: userId })
      .sort({ updatedAt: -1 })
      .populate(CHAT_POPULATE);
    const chats = await Promise.all(
      docs.map(async (doc) => {
        const unread = await this._countUnread(doc._id, userId);
        return toPlainChat(doc, unread);
      })
    );
    return chats;
  }

  async createChat({
    chatName = '',
    description = '',
    isGroupChat = false,
    participants,
    groupAdmins = [],
    avatarColor = '#00a884',
  }) {
    const doc = await ChatModel.create({
      chatName,
      description,
      isGroupChat,
      participants,
      groupAdmins,
      avatarColor,
    });
    const populated = await ChatModel.findById(doc._id).populate(CHAT_POPULATE);
    return toPlainChat(populated, 0);
  }

  async updateChat(chatId, updates) {
    if (!mongoose.isValidObjectId(chatId)) return null;
    const doc = await ChatModel.findByIdAndUpdate(chatId, updates, { new: true }).populate(
      CHAT_POPULATE
    );
    return toPlainChat(doc, 0);
  }

  async findMessageByClientTempId(senderId, clientTempId) {
    if (!clientTempId) return null;
    const doc = await MessageModel.findOne({ sender: senderId, clientTempId }).populate(
      MESSAGE_POPULATE
    );
    return toPlainMessage(doc);
  }

  async findMessageById(messageId) {
    if (!mongoose.isValidObjectId(messageId)) return null;
    const doc = await MessageModel.findById(messageId).populate(MESSAGE_POPULATE);
    return toPlainMessage(doc);
  }

  async listMessages(chatId, { limit = 100 } = {}) {
    if (!mongoose.isValidObjectId(chatId)) return [];
    const docs = await MessageModel.find({ chat: chatId })
      .sort({ createdAt: 1 })
      .limit(limit || 200)
      .populate(MESSAGE_POPULATE);
    return docs.map(toPlainMessage);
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
    const doc = await MessageModel.create({
      chat,
      sender,
      content,
      messageType,
      attachment,
      replyTo,
      deliveredTo: [...new Set([String(sender), ...deliveredTo.map(String)])],
      readBy: [...new Set([String(sender), ...readBy.map(String)])],
      clientTempId,
      ...(createdAt ? { createdAt, updatedAt: createdAt } : {}),
    });
    await ChatModel.findByIdAndUpdate(chat, { latestMessage: doc._id });
    const populated = await MessageModel.findById(doc._id).populate(MESSAGE_POPULATE);
    return toPlainMessage(populated);
  }

  async markChatMessagesDelivered(userId, chatIds) {
    const pending = await MessageModel.find({
      chat: { $in: chatIds },
      sender: { $ne: userId },
      deliveredTo: { $ne: userId },
    }).select('_id chat');

    if (pending.length === 0) return new Map();

    await MessageModel.updateMany(
      { _id: { $in: pending.map((m) => m._id) } },
      { $addToSet: { deliveredTo: userId } }
    );

    const updatedByChat = new Map();
    for (const m of pending) {
      const cid = String(m.chat);
      if (!updatedByChat.has(cid)) updatedByChat.set(cid, []);
      updatedByChat.get(cid).push(String(m._id));
    }
    return updatedByChat;
  }

  async markChatMessagesRead(chatId, userId) {
    const unread = await MessageModel.find({
      chat: chatId,
      sender: { $ne: userId },
      readBy: { $ne: userId },
    }).select('_id');

    if (unread.length === 0) return [];

    const ids = unread.map((m) => m._id);
    await MessageModel.updateMany(
      { _id: { $in: ids } },
      { $addToSet: { deliveredTo: userId, readBy: userId } }
    );
    return ids.map(String);
  }

  async toggleReaction(messageId, userId, emoji) {
    const doc = await MessageModel.findById(messageId);
    if (!doc) return null;
    const uid = String(userId);
    const existingIdx = doc.reactions.findIndex(
      (r) => String(r.user) === uid && r.emoji === emoji
    );
    if (existingIdx !== -1) {
      doc.reactions.splice(existingIdx, 1);
    } else {
      doc.reactions = doc.reactions.filter((r) => String(r.user) !== uid);
      doc.reactions.push({ user: userId, emoji });
    }
    await doc.save();
    const populated = await MessageModel.findById(doc._id).populate(MESSAGE_POPULATE);
    return toPlainMessage(populated);
  }

  async softDeleteMessage(messageId) {
    const doc = await MessageModel.findByIdAndUpdate(
      messageId,
      {
        deletedForAll: true,
        content: 'This message was deleted',
        attachment: null,
      },
      { new: true }
    ).populate(MESSAGE_POPULATE);
    return toPlainMessage(doc);
  }
}
