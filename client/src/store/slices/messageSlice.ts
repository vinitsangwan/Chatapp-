import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { apiRequest } from '../../services/api';
import { offlineCache } from '../../services/offlineCache';
import type { Attachment, Message, QueuedMessage, ReplyPreview, User } from '../../types/chat';

interface MessageState {
  byChat: Record<string, Message[]>;
  outbox: QueuedMessage[];
  loadingChatId: string | null;
  replyingTo: Message | null;
}

const initialState: MessageState = {
  byChat: {},
  outbox: [],
  loadingChatId: null,
  replyingTo: null,
};

type RootLike = {
  auth: { token: string | null; user: User | null };
  messages: MessageState;
};

export const fetchMessages = createAsyncThunk(
  'messages/fetchByChat',
  async (chatId: string, { getState }) => {
    const state = getState() as RootLike;
    const { token, user } = state.auth;
    if (!token || !user) return { chatId, messages: [] as Message[] };
    try {
      const data = await apiRequest<{ messages: Message[] }>(`/messages/${chatId}`, { token });
      const pendingLocal = (state.messages.byChat[chatId] || []).filter((m) => m.pending);
      const merged = [...data.messages];
      for (const p of pendingLocal) {
        if (!merged.some((m) => m.clientTempId && m.clientTempId === p.clientTempId)) {
          merged.push(p);
        }
      }
      const nextMap = { ...state.messages.byChat, [chatId]: merged };
      offlineCache.setMessages(user._id, nextMap);
      return { chatId, messages: merged };
    } catch {
      const cached = offlineCache.getMessages(user._id)[chatId] || [];
      return { chatId, messages: cached };
    }
  }
);

export const sendMessage = createAsyncThunk(
  'messages/send',
  async (
    payload: {
      chatId: string;
      content: string;
      attachment?: Attachment | null;
      replyTo?: Message | null;
    },
    { getState, dispatch }
  ) => {
    const state = getState() as RootLike;
    const { token, user } = state.auth;
    if (!token || !user) throw new Error('Not authenticated');

    const clientTempId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    const replyPreview: ReplyPreview | null = payload.replyTo
      ? {
          _id: payload.replyTo._id,
          id: payload.replyTo._id,
          content: payload.replyTo.content,
          messageType: payload.replyTo.messageType,
          deletedForAll: payload.replyTo.deletedForAll,
          sender: payload.replyTo.sender,
        }
      : null;

    const optimistic: Message = {
      _id: clientTempId,
      id: clientTempId,
      chat: payload.chatId,
      sender: user,
      content: payload.content,
      messageType: payload.attachment ? 'attachment' : 'text',
      attachment: payload.attachment || null,
      replyTo: replyPreview,
      deliveredTo: [user._id],
      readBy: [user._id],
      reactions: [],
      clientTempId,
      pending: true,
      createdAt: now,
    };

    dispatch(addOptimisticMessage({ message: optimistic, currentUserId: user._id }));

    try {
      const data = await apiRequest<{ message: Message }>('/messages', {
        method: 'POST',
        token,
        body: JSON.stringify({
          chatId: payload.chatId,
          content: payload.content,
          messageType: payload.attachment ? 'attachment' : 'text',
          attachment: payload.attachment || null,
          replyTo: payload.replyTo?._id || null,
          clientTempId,
        }),
      });
      dispatch(
        confirmMessageSent({
          clientTempId,
          message: data.message,
          currentUserId: user._id,
        })
      );
      return data.message;
    } catch {
      // Queue for automatic offline sync when local server reconnects
      dispatch(
        enqueueOfflineMessage({
          currentUserId: user._id,
          item: {
            clientTempId,
            chatId: payload.chatId,
            content: payload.content,
            messageType: payload.attachment ? 'attachment' : 'text',
            attachment: payload.attachment || null,
            replyToId: payload.replyTo?._id || null,
            replyToPreview: replyPreview,
            createdAt: now,
          },
        })
      );
      return optimistic;
    }
  }
);

export const flushOutbox = createAsyncThunk(
  'messages/flushOutbox',
  async (_, { getState, dispatch }) => {
    const state = getState() as RootLike;
    const { token, user } = state.auth;
    if (!token || !user) return;
    const queue = [...state.messages.outbox];
    if (queue.length === 0) return;

    for (const item of queue) {
      try {
        const data = await apiRequest<{ message: Message }>('/messages', {
          method: 'POST',
          token,
          body: JSON.stringify({
            chatId: item.chatId,
            content: item.content,
            messageType: item.messageType,
            attachment: item.attachment || null,
            replyTo: item.replyToId || null,
            clientTempId: item.clientTempId,
          }),
        });
        dispatch(
          confirmMessageSent({
            clientTempId: item.clientTempId,
            message: data.message,
            currentUserId: user._id,
          })
        );
        dispatch(removeFromOutbox({ clientTempId: item.clientTempId, currentUserId: user._id }));
      } catch {
        // Stop flushing on first network failure; remaining items stay queued
        break;
      }
    }
  }
);

export const reactToMessage = createAsyncThunk(
  'messages/react',
  async (payload: { messageId: string; emoji: string }, { getState }) => {
    const state = getState() as RootLike;
    const data = await apiRequest<{ message: Message }>(
      `/messages/${payload.messageId}/react`,
      {
        method: 'POST',
        token: state.auth.token,
        body: JSON.stringify({ emoji: payload.emoji }),
      }
    );
    return data.message;
  }
);

export const deleteMessage = createAsyncThunk(
  'messages/delete',
  async (messageId: string, { getState }) => {
    const state = getState() as RootLike;
    const data = await apiRequest<{ message: Message }>(`/messages/${messageId}`, {
      method: 'DELETE',
      token: state.auth.token,
    });
    return data.message;
  }
);

const messageSlice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    loadCachedMessages(state, action: PayloadAction<string>) {
      state.byChat = offlineCache.getMessages(action.payload);
      state.outbox = offlineCache.getOutbox(action.payload);
    },
    setReplyingTo(state, action: PayloadAction<Message | null>) {
      state.replyingTo = action.payload;
    },
    addOptimisticMessage(
      state,
      action: PayloadAction<{ message: Message; currentUserId: string }>
    ) {
      const { message, currentUserId } = action.payload;
      const list = state.byChat[message.chat] || [];
      list.push(message);
      state.byChat[message.chat] = list;
      state.replyingTo = null;
      offlineCache.setMessages(currentUserId, state.byChat);
    },
    confirmMessageSent(
      state,
      action: PayloadAction<{ clientTempId: string; message: Message; currentUserId: string }>
    ) {
      const { clientTempId, message, currentUserId } = action.payload;
      const list = state.byChat[message.chat] || [];
      const idx = list.findIndex(
        (m) => m._id === clientTempId || (m.clientTempId && m.clientTempId === clientTempId)
      );
      if (idx >= 0) {
        list[idx] = { ...message, pending: false };
      } else if (!list.some((m) => m._id === message._id)) {
        list.push({ ...message, pending: false });
      }
      state.byChat[message.chat] = list;
      offlineCache.setMessages(currentUserId, state.byChat);
    },
    enqueueOfflineMessage(
      state,
      action: PayloadAction<{ item: QueuedMessage; currentUserId: string }>
    ) {
      const { item, currentUserId } = action.payload;
      if (!state.outbox.some((q) => q.clientTempId === item.clientTempId)) {
        state.outbox.push(item);
        offlineCache.setOutbox(currentUserId, state.outbox);
      }
    },
    removeFromOutbox(
      state,
      action: PayloadAction<{ clientTempId: string; currentUserId: string }>
    ) {
      state.outbox = state.outbox.filter((q) => q.clientTempId !== action.payload.clientTempId);
      offlineCache.setOutbox(action.payload.currentUserId, state.outbox);
    },
    receiveRealtimeMessage(
      state,
      action: PayloadAction<{ message: Message; currentUserId: string }>
    ) {
      const { message, currentUserId } = action.payload;
      const list = state.byChat[message.chat] || [];
      const existingIdx = list.findIndex(
        (m) =>
          m._id === message._id ||
          (message.clientTempId && m.clientTempId === message.clientTempId)
      );
      if (existingIdx >= 0) {
        list[existingIdx] = { ...message, pending: false };
      } else {
        list.push(message);
      }
      state.byChat[message.chat] = list;
      offlineCache.setMessages(currentUserId, state.byChat);
    },
    updateRealtimeMessage(
      state,
      action: PayloadAction<{ message: Message; currentUserId: string }>
    ) {
      const { message, currentUserId } = action.payload;
      const list = state.byChat[message.chat] || [];
      const idx = list.findIndex((m) => m._id === message._id);
      if (idx >= 0) {
        list[idx] = message;
        state.byChat[message.chat] = list;
        offlineCache.setMessages(currentUserId, state.byChat);
      }
    },
    applyDeliveredReceipt(
      state,
      action: PayloadAction<{ chatId: string; userId: string; messageIds: string[] }>
    ) {
      const { chatId, userId, messageIds } = action.payload;
      const idSet = new Set(messageIds);
      const list = state.byChat[chatId] || [];
      for (const m of list) {
        if (idSet.has(m._id) && !m.deliveredTo.includes(userId)) {
          m.deliveredTo.push(userId);
        }
      }
    },
    applyReadReceipt(
      state,
      action: PayloadAction<{ chatId: string; userId: string; messageIds: string[] }>
    ) {
      const { chatId, userId, messageIds } = action.payload;
      const idSet = new Set(messageIds);
      const list = state.byChat[chatId] || [];
      for (const m of list) {
        if (idSet.has(m._id)) {
          if (!m.deliveredTo.includes(userId)) m.deliveredTo.push(userId);
          if (!m.readBy.includes(userId)) m.readBy.push(userId);
        }
      }
    },
    resetMessagesState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMessages.pending, (state, action) => {
        state.loadingChatId = action.meta.arg;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.loadingChatId = null;
        state.byChat[action.payload.chatId] = action.payload.messages;
      })
      .addCase(fetchMessages.rejected, (state) => {
        state.loadingChatId = null;
      })
      .addCase(reactToMessage.fulfilled, (state, action) => {
        const msg = action.payload;
        const list = state.byChat[msg.chat] || [];
        const idx = list.findIndex((m) => m._id === msg._id);
        if (idx >= 0) list[idx] = msg;
      })
      .addCase(deleteMessage.fulfilled, (state, action) => {
        const msg = action.payload;
        const list = state.byChat[msg.chat] || [];
        const idx = list.findIndex((m) => m._id === msg._id);
        if (idx >= 0) list[idx] = msg;
      });
  },
});

export const {
  loadCachedMessages,
  setReplyingTo,
  addOptimisticMessage,
  confirmMessageSent,
  enqueueOfflineMessage,
  removeFromOutbox,
  receiveRealtimeMessage,
  updateRealtimeMessage,
  applyDeliveredReceipt,
  applyReadReceipt,
  resetMessagesState,
} = messageSlice.actions;

export default messageSlice.reducer;
