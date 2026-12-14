import type { Chat, Message, QueuedMessage, User } from '../types/chat';

const TOKEN_KEY = 'chatapp_jwt_token';
const USER_KEY = 'chatapp_user';
const THEME_KEY = 'chatapp_theme';

function userKey(prefix: string, userId: string) {
  return `chatapp_${prefix}_${userId}`;
}

export const offlineCache = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  setSession(token: string, user: User) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  setUser(user: User) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  getUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getTheme(): 'dark' | 'light' {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  },

  setTheme(theme: 'dark' | 'light') {
    localStorage.setItem(THEME_KEY, theme);
  },

  getChats(userId: string): Chat[] {
    try {
      const raw = localStorage.getItem(userKey('chats', userId));
      return raw ? (JSON.parse(raw) as Chat[]) : [];
    } catch {
      return [];
    }
  },

  setChats(userId: string, chats: Chat[]) {
    try {
      localStorage.setItem(userKey('chats', userId), JSON.stringify(chats));
    } catch {
      // ignore quota errors
    }
  },

  getMessages(userId: string): Record<string, Message[]> {
    try {
      const raw = localStorage.getItem(userKey('messages', userId));
      return raw ? (JSON.parse(raw) as Record<string, Message[]>) : {};
    } catch {
      return {};
    }
  },

  setMessages(userId: string, byChat: Record<string, Message[]>) {
    try {
      localStorage.setItem(userKey('messages', userId), JSON.stringify(byChat));
    } catch {
      // ignore quota errors
    }
  },

  getOutbox(userId: string): QueuedMessage[] {
    try {
      const raw = localStorage.getItem(userKey('outbox', userId));
      return raw ? (JSON.parse(raw) as QueuedMessage[]) : [];
    } catch {
      return [];
    }
  },

  setOutbox(userId: string, queue: QueuedMessage[]) {
    try {
      localStorage.setItem(userKey('outbox', userId), JSON.stringify(queue));
    } catch {
      // ignore quota errors
    }
  },
};
