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
  if (chat.isGroupChat) return chat.avatarColor || '#bdbdbd';
  const partner = getDirectPartner(chat, currentUserId);
  return partner?.avatarColor || chat.avatarColor || '#bdbdbd';
}

export function formatMessageTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatDateDot(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function formatChatListTime(iso: string): string {
  return formatDateDot(iso);
}

export function formatLastSeen(iso?: string): string {
  if (!iso) return 'offline';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'offline';
  return `last seen ${formatDateDot(iso)} at ${formatMessageTime(iso)}`;
}
