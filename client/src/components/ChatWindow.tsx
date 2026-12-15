import { Fragment, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  MessagesSquare,
  MoreVertical,
  Paperclip,
  Search,
  Send,
  Smile,
  Users,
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
import { setSidebarView } from '../store/slices/uiSlice';
import { getSocket } from '../services/socket';
import type { Attachment } from '../types/chat';
import {
  formatDateDot,
  formatLastSeen,
  getChatAvatarColor,
  getChatDisplayName,
  getDirectPartner,
} from '../utils/chatHelpers';
import { Avatar } from './Avatar';
import { MessageBubble } from './MessageBubble';

const EMOJI_SECTIONS = [
  {
    label: 'Frequently Used',
    emojis: ['😄', '👎', '😗', '😆', '🥳', '😅', '😁', '😊', '😙'],
  },
  {
    label: 'Smileys & People',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂',
      '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
      '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪',
      '👍', '👏', '🙌', '🙏', '🔥', '🎉', '❤️', '🚀',
    ],
  },
];

export function ChatWindow() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId, onlineUserIds, typingByChat } = useAppSelector((s) => s.chats);
  const { byChat, replyingTo, loadingChatId } = useAppSelector((s) => s.messages);
  const { theme, storageMode } = useAppSelector((s) => s.ui);
  const isDark = theme === 'dark';

  const activeChat = chats.find((c) => c._id === activeChatId) || null;
  const messages = activeChatId ? byChat[activeChatId] || [] : [];

  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [messageSearch, setMessageSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);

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
    setChatMenuOpen(false);
  }, [activeChatId, dispatch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeChatId]);

  // Empty welcome screen matching start_new_group_chat.png
  if (!activeChat) {
    return (
      <main
        className={`hidden md:flex flex-1 flex-col items-center justify-center p-8 text-center ${
          isDark ? 'bg-[#111b21] text-[#e9edef]' : 'bg-[#f4f5f6] text-[#111827]'
        }`}
      >
        <MessagesSquare className="w-20 h-20 mb-5 text-current" strokeWidth={1.8} />
        <h2 className="text-3xl font-bold mb-2">Welcome, {user.name}!</h2>
        <p className="text-sm opacity-75">
          Offline-First MERN ChatApp ({storageMode}) · Select a chat or start a new one.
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

  let lastDateLabel = '';

  return (
    <main
      className={`flex-1 flex flex-col h-full min-w-0 relative ${
        isDark ? 'bg-[#0b141a]' : 'bg-[#f4f5f6]'
      }`}
    >
      {/* Top Chat Header (matching homepage.png) */}
      <header
        className={`h-[68px] px-5 flex items-center justify-between shrink-0 border-b ${
          isDark
            ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
            : 'bg-[#ededed] border-[#e5e7eb] text-[#111827]'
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
            onClick={() => activeChat.isGroupChat && dispatch(setSidebarView('editGroup'))}
            className={`flex items-center gap-3 min-w-0 text-left ${
              activeChat.isGroupChat ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <Avatar name={displayName} color={avatarColor} online={partnerOnline} />
            <div className="min-w-0">
              <div className="text-[15px] font-medium truncate">{displayName}</div>
              <div
                className={`text-xs truncate ${
                  typingUsers.length > 0 || partnerOnline
                    ? 'text-[#1976d2] font-medium'
                    : 'opacity-65'
                }`}
              >
                {subtitle}
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            title="Search in conversation"
            onClick={() => setShowSearchBar((v) => !v)}
            className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="Chat options"
            onClick={() => setChatMenuOpen((v) => !v)}
            className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {chatMenuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setChatMenuOpen(false)} />
              <div
                className={`absolute right-0 top-11 z-30 w-44 rounded-md shadow-lg border py-1 text-sm ${
                  isDark
                    ? 'bg-[#233138] border-[#2a3942] text-[#e9edef]'
                    : 'bg-white border-gray-200 text-[#111827]'
                }`}
              >
                {activeChat.isGroupChat && (
                  <button
                    type="button"
                    onClick={() => {
                      setChatMenuOpen(false);
                      dispatch(setSidebarView('editGroup'));
                    }}
                    className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Users className="w-4 h-4 opacity-70" />
                    Edit Group Chat
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setChatMenuOpen(false);
                    setShowSearchBar((v) => !v);
                  }}
                  className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  <Search className="w-4 h-4 opacity-70" />
                  Search Messages
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatMenuOpen(false);
                    dispatch(setActiveChatId(null));
                  }}
                  className="w-full px-4 py-2 text-left flex items-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-4 h-4 opacity-70" />
                  Close Chat
                </button>
              </div>
            </>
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

      {/* Messages Canvas */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-5">
        {loadingChatId === activeChat._id && visibleMessages.length === 0 ? (
          <div className="text-center text-xs opacity-60 mt-10">Loading messages...</div>
        ) : visibleMessages.length === 0 ? (
          <div className="text-center text-xs opacity-60 mt-10">
            No messages yet. Say hello!
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const dateLabel = formatDateDot(msg.createdAt);
            const showDatePill = dateLabel && dateLabel !== lastDateLabel;
            if (showDatePill) lastDateLabel = dateLabel;

            return (
              <Fragment key={msg._id}>
                {showDatePill && (
                  <div className="flex justify-center my-4">
                    <span
                      className={`px-4 py-1.5 rounded-xl text-xs italic shadow-xs ${
                        isDark ? 'bg-[#182229] text-[#aebac1]' : 'bg-[#fcecd2] text-[#1f2937]'
                      }`}
                    >
                      {dateLabel}
                    </span>
                  </div>
                )}
                <MessageBubble
                  message={msg}
                  chat={activeChat}
                  currentUserId={user._id}
                  isDark={isDark}
                  onReply={(m) => dispatch(setReplyingTo(m))}
                  onReact={(messageId, emoji) => dispatch(reactToMessage({ messageId, emoji }))}
                  onDelete={(messageId) => dispatch(deleteMessage(messageId))}
                />
              </Fragment>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply Preview */}
      {replyingTo && (
        <div
          className={`px-5 py-2 flex items-center justify-between border-t ${
            isDark
              ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
              : 'bg-[#ededed] border-[#e5e7eb] text-[#111827]'
          }`}
        >
          <div className="border-l-4 border-[#0089a7] pl-3 min-w-0">
            <div className="text-xs font-semibold text-[#0089a7]">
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
          className={`px-5 py-2 flex items-center justify-between border-t ${
            isDark
              ? 'bg-[#182229] border-[#2a3942] text-[#e9edef]'
              : 'bg-white border-gray-200 text-gray-900'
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

      {/* Rich Categorized Emoji Picker (like send_messages.png) */}
      {showEmojiPicker && (
        <div
          className={`absolute bottom-[74px] left-4 z-30 w-72 max-h-72 overflow-y-auto rounded-lg shadow-xl border p-3 ${
            isDark
              ? 'bg-[#233138] border-[#2a3942] text-[#e9edef]'
              : 'bg-white border-gray-200 text-[#111827]'
          }`}
        >
          {EMOJI_SECTIONS.map((sec) => (
            <div key={sec.label} className="mb-3 last:mb-0">
              <div className="text-xs font-semibold opacity-65 mb-1.5">{sec.label}</div>
              <div className="grid grid-cols-8 gap-1">
                {sec.emojis.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setText((prev) => `${prev}${emoji}`)}
                    className="text-xl hover:scale-125 transition cursor-pointer py-0.5"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bottom Composer Bar (matching homepage.png & send_messages.png) */}
      <form
        onSubmit={handleSend}
        className={`h-[68px] px-4 flex items-center gap-3 border-t shrink-0 ${
          isDark
            ? 'bg-[#202c33] border-[#2a3942] text-[#e9edef]'
            : 'bg-[#ededed] border-[#e5e7eb] text-[#111827]'
        }`}
      >
        <button
          type="button"
          title="Emoji"
          onClick={() => setShowEmojiPicker((v) => !v)}
          className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <Smile className="w-6 h-6" />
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
          className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <Paperclip className="w-5 h-5" />
        </button>

        <div
          className={`flex-1 flex items-center rounded border px-3.5 py-2 ${
            isDark
              ? 'bg-[#2a3942] border-[#3b4a54] text-[#e9edef]'
              : 'bg-white border-[#c4c4c4] text-[#111827]'
          }`}
        >
          <input
            type="text"
            value={text}
            onChange={(e) => handleTyping(e.target.value)}
            placeholder="Enter new message ..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:opacity-65"
          />
          <button
            type="submit"
            disabled={!text.trim() && !attachment}
            className="ml-2 p-1 text-[#54656f] dark:text-[#aebac1] hover:text-[#1976d2] disabled:opacity-40 transition cursor-pointer shrink-0"
            title="Send"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </main>
  );
}
