import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Info,
  MessageSquare,
  Paperclip,
  Search,
  SendHorizontal,
  Smile,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { markChatRead, setActiveChatId } from '../store/slices/chatSlice';
import {
  deleteMessage,
  fetchMessages,
  reactToMessage,
  sendMessage,
  setReplyingTo,
} from '../store/slices/messageSlice';
import { setShowGroupInfoDrawer } from '../store/slices/uiSlice';
import { getSocket } from '../services/socket';
import type { Attachment } from '../types/chat';
import {
  formatLastSeen,
  getChatAvatarColor,
  getChatDisplayName,
  getDirectPartner,
} from '../utils/chatHelpers';
import { Avatar } from './Avatar';
import { MessageBubble } from './MessageBubble';

const EMOJI_GRID = [
  '😀', '😂', '🥰', '😎', '🤔', '🙌',
  '👍', '👏', '🔥', '🎉', '❤️', '🙏',
  '✅', '🚀', '💡', '⚡', '📌', '👋',
];

export function ChatWindow() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId, onlineUserIds, typingByChat } = useAppSelector((s) => s.chats);
  const { byChat, replyingTo, loadingChatId } = useAppSelector((s) => s.messages);
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const activeChat = chats.find((c) => c._id === activeChatId) || null;
  const messages = activeChatId ? byChat[activeChatId] || [] : [];

  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [messageSearch, setMessageSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (!activeChatId) return;
    dispatch(fetchMessages(activeChatId));
    dispatch(markChatRead(activeChatId));
    const socket = getSocket();
    socket?.emit('chat:join', activeChatId);
    socket?.emit('chat:read', { chatId: activeChatId });
    setShowSearchBar(false);
    setMessageSearch('');
  }, [activeChatId, dispatch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  if (!activeChat) {
    return (
      <main
        className={`hidden md:flex flex-1 flex-col items-center justify-center p-8 text-center ${
          isDark ? 'bg-[#222e35] text-[#e9edef]' : 'bg-[#f0f2f5] text-[#41525d]'
        }`}
      >
        <div className="w-20 h-20 rounded-full bg-[#00a884]/15 flex items-center justify-center mb-5">
          <MessageSquare className="w-10 h-10 text-[#00a884]" />
        </div>
        <h2 className="text-2xl font-light mb-2">ChatApp Offline</h2>
        <p className="text-sm opacity-75 max-w-md leading-relaxed">
          Select an individual or group conversation from the left sidebar, or create a new chat.
          Messages sync in real time over your local server with zero internet required.
        </p>
      </main>
    );
  }

  const displayName = getChatDisplayName(activeChat, user._id);
  const avatarColor = getChatAvatarColor(activeChat, user._id);
  const partner = getDirectPartner(activeChat, user._id);
  const partnerOnline = partner ? onlineUserIds.includes(partner._id) : false;
  const typingUsers = (typingByChat[activeChat._id] || []).filter((t) => t.userId !== user._id);

  const subtitle = (() => {
    if (typingUsers.length > 0) {
      return activeChat.isGroupChat
        ? `${typingUsers.map((t) => t.userName.split(' ')[0]).join(', ')} typing...`
        : 'typing...';
    }
    if (activeChat.isGroupChat) {
      return `${activeChat.participants.length} members · ${activeChat.participants
        .map((p) => p.name.split(' ')[0])
        .join(', ')}`;
    }
    return partnerOnline ? 'online' : formatLastSeen(partner?.lastSeen);
  })();

  const handleTyping = (value: string) => {
    setText(value);
    const socket = getSocket();
    if (!socket || !activeChat) return;
    socket.emit('typing:start', { chatId: activeChat._id });
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      socket.emit('typing:stop', { chatId: activeChat._id });
    }, 1500);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!text.trim() && !attachment) return;
    const contentToSend = text.trim();
    const attachmentToSend = attachment;
    const replyTarget = replyingTo;

    setText('');
    setAttachment(null);
    setShowEmojiPicker(false);

    const socket = getSocket();
    socket?.emit('typing:stop', { chatId: activeChat._id });

    await dispatch(
      sendMessage({
        chatId: activeChat._id,
        content: contentToSend,
        attachment: attachmentToSend,
        replyTo: replyTarget,
      })
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      alert('Please choose a file under 1.5 MB for local offline storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const visibleMessages = messageSearch.trim()
    ? messages.filter((m) =>
        m.content.toLowerCase().includes(messageSearch.trim().toLowerCase())
      )
    : messages;

  return (
    <main className="flex-1 flex flex-col h-full min-w-0 relative">
      {/* Chat Header */}
      <header
        className={`h-16 px-4 flex items-center justify-between shrink-0 border-b ${
          isDark
            ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
            : 'bg-[#f0f2f5] border-gray-200 text-[#111b21]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => dispatch(setActiveChatId(null))}
            className="md:hidden p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => activeChat.isGroupChat && dispatch(setShowGroupInfoDrawer(true))}
            className={`flex items-center gap-3 min-w-0 text-left ${
              activeChat.isGroupChat ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <Avatar
              name={displayName}
              color={avatarColor}
              isGroup={activeChat.isGroupChat}
              online={partnerOnline}
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{displayName}</div>
              <div
                className={`text-xs truncate ${
                  typingUsers.length > 0 || partnerOnline
                    ? 'text-[#00a884] font-medium'
                    : 'opacity-65'
                }`}
              >
                {subtitle}
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Search in conversation"
            onClick={() => setShowSearchBar((v) => !v)}
            className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>
          {activeChat.isGroupChat && (
            <button
              type="button"
              title="Group Info & Members"
              onClick={() => dispatch(setShowGroupInfoDrawer(true))}
              className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <Info className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      {/* In-Chat Search Bar */}
      {showSearchBar && (
        <div
          className={`px-4 py-2 flex items-center gap-2 border-b ${
            isDark
              ? 'bg-[#111b21] border-[#2a3942] text-white'
              : 'bg-white border-gray-200 text-gray-900'
          }`}
        >
          <Search className="w-4 h-4 opacity-60" />
          <input
            type="text"
            autoFocus
            value={messageSearch}
            onChange={(e) => setMessageSearch(e.target.value)}
            placeholder="Search messages in this chat..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setShowSearchBar(false);
              setMessageSearch('');
            }}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div
        className={`flex-1 overflow-y-auto px-4 sm:px-8 py-4 ${
          isDark ? 'chat-wallpaper-dark' : 'chat-wallpaper-light'
        }`}
      >
        {loadingChatId === activeChat._id && visibleMessages.length === 0 ? (
          <div className="text-center text-xs opacity-60 mt-10">Loading messages...</div>
        ) : visibleMessages.length === 0 ? (
          <div className="text-center text-xs opacity-60 mt-10">
            No messages yet. Say hello!
          </div>
        ) : (
          visibleMessages.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              chat={activeChat}
              currentUserId={user._id}
              isDark={isDark}
              onReply={(m) => dispatch(setReplyingTo(m))}
              onReact={(messageId, emoji) => dispatch(reactToMessage({ messageId, emoji }))}
              onDelete={(messageId) => dispatch(deleteMessage(messageId))}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply Preview */}
      {replyingTo && (
        <div
          className={`px-4 py-2 flex items-center justify-between border-t ${
            isDark
              ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
              : 'bg-[#f0f2f5] border-gray-200 text-[#111b21]'
          }`}
        >
          <div className="border-l-4 border-[#00a884] pl-3 min-w-0">
            <div className="text-xs font-semibold text-[#00a884]">
              Replying to {replyingTo.sender?.name}
            </div>
            <div className="text-xs opacity-75 truncate">
              {replyingTo.content || replyingTo.attachment?.name || 'Attachment'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setReplyingTo(null))}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Attachment Preview */}
      {attachment && (
        <div
          className={`px-4 py-2 flex items-center justify-between border-t ${
            isDark
              ? 'bg-[#182229] border-[#2a3942] text-[#e9edef]'
              : 'bg-gray-50 border-gray-200 text-gray-900'
          }`}
        >
          <div className="text-xs truncate">
            Attached: <span className="font-semibold">{attachment.name}</span> (
            {(attachment.size / 1024).toFixed(1)} KB)
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Emoji Popover */}
      {showEmojiPicker && (
        <div
          className={`absolute bottom-16 left-4 z-30 p-3 rounded-xl shadow-xl border grid grid-cols-6 gap-2 ${
            isDark ? 'bg-[#233138] border-[#2a3942]' : 'bg-white border-gray-200'
          }`}
        >
          {EMOJI_GRID.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setText((prev) => `${prev}${emoji}`)}
              className="text-xl hover:scale-125 transition cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Message Composer */}
      <form
        onSubmit={handleSend}
        className={`px-3 py-2.5 flex items-center gap-2 border-t ${
          isDark
            ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
            : 'bg-[#f0f2f5] border-gray-200 text-[#111b21]'
        }`}
      >
        <button
          type="button"
          title="Emoji"
          onClick={() => setShowEmojiPicker((v) => !v)}
          className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
        >
          <Smile className="w-5 h-5 opacity-75" />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          title="Attach local image or file"
          onClick={() => fileInputRef.current?.click()}
          className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
        >
          <Paperclip className="w-5 h-5 opacity-75" />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => handleTyping(e.target.value)}
          placeholder="Type a message"
          className={`flex-1 px-4 py-2.5 rounded-lg text-sm outline-none ${
            isDark
              ? 'bg-[#2a3942] text-[#e9edef] placeholder:text-[#8696a0]'
              : 'bg-white text-[#111b21] placeholder:text-[#667781]'
          }`}
        />

        <button
          type="submit"
          disabled={!text.trim() && !attachment}
          className="p-2.5 rounded-full bg-[#00a884] text-white hover:bg-[#008f72] disabled:opacity-40 transition cursor-pointer"
          title="Send"
        >
          <SendHorizontal className="w-5 h-5" />
        </button>
      </form>
    </main>
  );
}
