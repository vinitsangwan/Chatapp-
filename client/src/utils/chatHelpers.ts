import type { Chat, User } from '../types/chat';

export function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getDirectPartner(chat: Chat, currentUserId: string): User | null {
  if (chat.isGroupChat) return null;
  return (
    chat.participants.find((p) => p._id !== currentUserId) ||
    chat.participants[0] ||
    null
  );
}

export function getChatDisplayName(chat: Chat, currentUserId: string): string {
  if (chat.isGroupChat) {
    return chat.chatName || 'Unnamed Group';
  }
  const partner = getDirectPartner(chat, currentUserId);
  return partner?.name || 'Direct Chat';
}

export function getChatAvatarColor(chat: Chat, currentUserId: string): string {
  if (chat.isGroupChat) return chat.avatarColor || '#008069';
  const partner = getDirectPartner(chat, currentUserId);
  return partner?.avatarColor || chat.avatarColor || '#00a884';
}

export function formatMessageTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatChatListTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatLastSeen(iso?: string): string {
  if (!iso) return 'offline';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'offline';
  return `last seen ${formatChatListTime(iso)} at ${formatMessageTime(iso)}`;
}
