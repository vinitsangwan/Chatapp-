export interface User {
  _id: string;
  id: string;
  name: string;
  email: string;
  phone?: string;
  about?: string;
  avatarColor: string;
  lastSeen: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReplyPreview {
  _id: string;
  id: string;
  content: string;
  messageType: 'text' | 'system' | 'attachment';
  deletedForAll?: boolean;
  sender: User;
}

export interface Attachment {
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

export interface Reaction {
  emoji: string;
  user: string;
}

export interface Message {
  _id: string;
  id: string;
  chat: string;
  sender: User;
  content: string;
  messageType: 'text' | 'system' | 'attachment';
  attachment?: Attachment | null;
  replyTo?: ReplyPreview | null;
  deliveredTo: string[];
  readBy: string[];
  reactions: Reaction[];
  deletedForAll?: boolean;
  clientTempId?: string | null;
  pending?: boolean;
  failed?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Chat {
  _id: string;
  id: string;
  chatName: string;
  description?: string;
  isGroupChat: boolean;
  participants: User[];
  groupAdmins: User[];
  avatarColor: string;
  latestMessage?: Message | null;
  unreadCount: number;
  createdAt?: string;
  updatedAt: string;
}

export interface QueuedMessage {
  clientTempId: string;
  chatId: string;
  content: string;
  messageType: 'text' | 'attachment';
  attachment?: Attachment | null;
  replyToId?: string | null;
  replyToPreview?: ReplyPreview | null;
  createdAt: string;
}
