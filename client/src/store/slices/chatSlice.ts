import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { apiRequest } from '../../services/api';
import { offlineCache } from '../../services/offlineCache';
import type { Chat, Message, User } from '../../types/chat';

interface TypingEntry {
  userId: string;
  userName: string;
}

interface ChatState {
  chats: Chat[];
  activeChatId: string | null;
  onlineUserIds: string[];
  typingByChat: Record<string, TypingEntry[]>;
  searchQuery: string;
  loading: boolean;
  error: string | null;
}

const initialState: ChatState = {
  chats: [],
  activeChatId: null,
  onlineUserIds: [],
  typingByChat: {},
  searchQuery: '',
  loading: false,
  error: null,
};

type RootLike = {
  auth: { token: string | null; user: User | null };
  chats: ChatState;
};

export const fetchChats = createAsyncThunk(
  'chats/fetchAll',
  async (_, { getState, rejectWithValue }) => {
    const state = getState() as RootLike;
    const { token, user } = state.auth;
    if (!token || !user) return [];
    try {
      const data = await apiRequest<{ chats: Chat[] }>('/chats', { token });
      offlineCache.setChats(user._id, data.chats);
      return data.chats;
    } catch (err) {
      const cached = offlineCache.getChats(user._id);
      if (cached.length > 0) return cached;
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to load chats');
    }
  }
);

export const accessDirectChat = createAsyncThunk(
  'chats/accessDirect',
  async (userId: string, { getState, rejectWithValue }) => {
    const state = getState() as RootLike;
    try {
      const data = await apiRequest<{ chat: Chat }>('/chats', {
        method: 'POST',
        token: state.auth.token,
        body: JSON.stringify({ userId }),
      });
      return data.chat;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to open chat');
    }
  }
);

export const createGroupChat = createAsyncThunk(
  'chats/createGroup',
  async (
    payload: { name: string; description?: string; userIds: string[] },
    { getState, rejectWithValue }
  ) => {
    const state = getState() as RootLike;
    try {
      const data = await apiRequest<{ chat: Chat }>('/chats/group', {
        method: 'POST',
        token: state.auth.token,
        body: JSON.stringify(payload),
      });
      return data.chat;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to create group');
    }
  }
);

export const updateGroupChat = createAsyncThunk(
  'chats/updateGroup',
  async (
    payload: { chatId: string; name?: string; description?: string },
    { getState, rejectWithValue }
  ) => {
    const state = getState() as RootLike;
    try {
      const data = await apiRequest<{ chat: Chat }>(`/chats/group/${payload.chatId}`, {
        method: 'PATCH',
        token: state.auth.token,
        body: JSON.stringify({ name: payload.name, description: payload.description }),
      });
      return data.chat;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to update group');
    }
  }
);

export const addGroupMember = createAsyncThunk(
  'chats/addMember',
  async (payload: { chatId: string; userId: string }, { getState, rejectWithValue }) => {
    const state = getState() as RootLike;
    try {
      const data = await apiRequest<{ chat: Chat }>(`/chats/group/${payload.chatId}/members`, {
        method: 'POST',
        token: state.auth.token,
        body: JSON.stringify({ userId: payload.userId }),
      });
      return data.chat;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to add member');
    }
  }
);

export const removeGroupMember = createAsyncThunk(
  'chats/removeMember',
  async (payload: { chatId: string; userId: string }, { getState, rejectWithValue }) => {
    const state = getState() as RootLike;
    try {
      const data = await apiRequest<{ chat: Chat }>(
        `/chats/group/${payload.chatId}/members/${payload.userId}`,
        {
          method: 'DELETE',
          token: state.auth.token,
        }
      );
      return { chat: data.chat, removedUserId: payload.userId };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Failed to remove member');
    }
  }
);

export const markChatRead = createAsyncThunk(
  'chats/markRead',
  async (chatId: string, { getState }) => {
    const state = getState() as RootLike;
    try {
      await apiRequest(`/chats/${chatId}/read`, {
        method: 'POST',
        token: state.auth.token,
      });
    } catch {
      // silent if offline
    }
    return chatId;
  }
);

function sortChatsByRecent(chats: Chat[]): Chat[] {
  return [...chats].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

const chatSlice = createSlice({
  name: 'chats',
  initialState,
  reducers: {
    loadCachedChats(state, action: PayloadAction<string>) {
      state.chats = offlineCache.getChats(action.payload);
    },
    setActiveChatId(state, action: PayloadAction<string | null>) {
      state.activeChatId = action.payload;
      if (action.payload) {
        const target = state.chats.find((c) => c._id === action.payload);
        if (target) target.unreadCount = 0;
      }
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    upsertChat(state, action: PayloadAction<{ chat: Chat; currentUserId?: string }>) {
      const { chat, currentUserId } = action.payload;
      const idx = state.chats.findIndex((c) => c._id === chat._id);
      const nextChat = {
        ...chat,
        unreadCount: state.activeChatId === chat._id ? 0 : chat.unreadCount,
      };
      if (idx >= 0) {
        state.chats[idx] = nextChat;
      } else {
        state.chats.unshift(nextChat);
      }
      state.chats = sortChatsByRecent(state.chats);
      if (currentUserId) {
        offlineCache.setChats(currentUserId, state.chats);
      }
    },
    removeChatById(state, action: PayloadAction<string>) {
      state.chats = state.chats.filter((c) => c._id !== action.payload);
      if (state.activeChatId === action.payload) {
        state.activeChatId = null;
      }
    },
    applyLatestMessageToChat(
      state,
      action: PayloadAction<{ message: Message; currentUserId: string }>
    ) {
      const { message, currentUserId } = action.payload;
      const chat = state.chats.find((c) => c._id === message.chat);
      if (!chat) return;
      chat.latestMessage = message;
      chat.updatedAt = message.createdAt;
      const isOwn = (message.sender?._id || message.sender?.id) === currentUserId;
      if (!isOwn && message.messageType !== 'system' && state.activeChatId !== chat._id) {
        chat.unreadCount = (chat.unreadCount || 0) + 1;
      }
      state.chats = sortChatsByRecent(state.chats);
      offlineCache.setChats(currentUserId, state.chats);
    },
    setOnlineUsers(state, action: PayloadAction<string[]>) {
      state.onlineUserIds = action.payload;
    },
    updateUserLastSeen(state, action: PayloadAction<{ userId: string; lastSeen: string }>) {
      const { userId, lastSeen } = action.payload;
      for (const chat of state.chats) {
        for (const p of chat.participants) {
          if (p._id === userId) {
            p.lastSeen = lastSeen;
          }
        }
      }
    },
    setTypingStatus(
      state,
      action: PayloadAction<{ chatId: string; userId: string; userName: string; isTyping: boolean }>
    ) {
      const { chatId, userId, userName, isTyping } = action.payload;
      const list = state.typingByChat[chatId] || [];
      if (isTyping) {
        if (!list.some((t) => t.userId === userId)) {
          state.typingByChat[chatId] = [...list, { userId, userName }];
        }
      } else {
        state.typingByChat[chatId] = list.filter((t) => t.userId !== userId);
      }
    },
    resetChatsState() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchChats.fulfilled, (state, action) => {
        state.loading = false;
        state.chats = sortChatsByRecent(action.payload);
      })
      .addCase(fetchChats.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Failed to load chats';
      })
      .addCase(accessDirectChat.fulfilled, (state, action) => {
        const idx = state.chats.findIndex((c) => c._id === action.payload._id);
        if (idx >= 0) state.chats[idx] = action.payload;
        else state.chats.unshift(action.payload);
        state.chats = sortChatsByRecent(state.chats);
        state.activeChatId = action.payload._id;
      })
      .addCase(createGroupChat.fulfilled, (state, action) => {
        const idx = state.chats.findIndex((c) => c._id === action.payload._id);
        if (idx >= 0) state.chats[idx] = action.payload;
        else state.chats.unshift(action.payload);
        state.chats = sortChatsByRecent(state.chats);
        state.activeChatId = action.payload._id;
      })
      .addCase(updateGroupChat.fulfilled, (state, action) => {
        const idx = state.chats.findIndex((c) => c._id === action.payload._id);
        if (idx >= 0) state.chats[idx] = action.payload;
      })
      .addCase(addGroupMember.fulfilled, (state, action) => {
        const idx = state.chats.findIndex((c) => c._id === action.payload._id);
        if (idx >= 0) state.chats[idx] = action.payload;
      })
      .addCase(removeGroupMember.fulfilled, (state, action) => {
        const { chat } = action.payload;
        const idx = state.chats.findIndex((c) => c._id === chat._id);
        if (idx >= 0) state.chats[idx] = chat;
      })
      .addCase(markChatRead.fulfilled, (state, action) => {
        const chat = state.chats.find((c) => c._id === action.payload);
        if (chat) chat.unreadCount = 0;
      })
      .addMatcher(
        (action): action is PayloadAction<{ message: Message; currentUserId: string }> =>
          action.type === 'messages/addOptimisticMessage' ||
          action.type === 'messages/confirmMessageSent',
        (state, action) => {
          const { message, currentUserId } = action.payload;
          const chat = state.chats.find((c) => c._id === message.chat);
          if (chat) {
            chat.latestMessage = message;
            chat.updatedAt = message.createdAt;
            state.chats = sortChatsByRecent(state.chats);
            offlineCache.setChats(currentUserId, state.chats);
          }
        }
      );
  },
});

export const {
  loadCachedChats,
  setActiveChatId,
  setSearchQuery,
  upsertChat,
  removeChatById,
  applyLatestMessageToChat,
  setOnlineUsers,
  updateUserLastSeen,
  setTypingStatus,
  resetChatsState,
} = chatSlice.actions;

export default chatSlice.reducer;
