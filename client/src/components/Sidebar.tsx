import {
  Check,
  CheckCheck,
  Clock,
  LogOut,
  MessageSquarePlus,
  Moon,
  Search,
  Sun,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { logout } from '../store/slices/authSlice';
import {
  resetChatsState,
  setActiveChatId,
  setSearchQuery,
} from '../store/slices/chatSlice';
import { resetMessagesState } from '../store/slices/messageSlice';
import {
  setShowNewChatModal,
  setShowNewGroupModal,
  setShowProfileDrawer,
  toggleTheme,
} from '../store/slices/uiSlice';
import { disconnectSocket } from '../services/socket';
import {
  formatChatListTime,
  getChatAvatarColor,
  getChatDisplayName,
  getDirectPartner,
} from '../utils/chatHelpers';
import { Avatar } from './Avatar';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId, onlineUserIds, typingByChat, searchQuery } = useAppSelector(
    (s) => s.chats
  );
  const outboxCount = useAppSelector((s) => s.messages.outbox.length);
  const { theme, socketConnected, storageMode } = useAppSelector((s) => s.ui);
  const isDark = theme === 'dark';

  const filteredChats = chats.filter((chat) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const name = getChatDisplayName(chat, user._id).toLowerCase();
    const last = (chat.latestMessage?.content || '').toLowerCase();
    return name.includes(q) || last.includes(q);
  });

  const handleLogout = () => {
    disconnectSocket();
    dispatch(resetChatsState());
    dispatch(resetMessagesState());
    dispatch(logout());
  };

  return (
    <aside
      className={`w-full md:w-[360px] lg:w-[400px] shrink-0 flex flex-col border-r h-full ${
        activeChatId ? 'hidden md:flex' : 'flex'
      } ${
        isDark
          ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
          : 'bg-white border-gray-200 text-[#111b21]'
      }`}
    >
      {/* Top Bar */}
      <header
        className={`h-16 px-4 flex items-center justify-between shrink-0 ${
          isDark ? 'bg-[#202c33]' : 'bg-[#f0f2f5]'
        }`}
      >
        <button
          type="button"
          onClick={() => dispatch(setShowProfileDrawer(true))}
          className="flex items-center gap-3 text-left cursor-pointer hover:opacity-85 transition min-w-0"
          title="Edit Profile"
        >
          <Avatar name={user.name} color={user.avatarColor} size="md" online={socketConnected} />
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{user.name}</div>
            <div className="text-[11px] opacity-70 truncate flex items-center gap-1">
              {socketConnected ? (
                <>
                  <Wifi className="w-3 h-3 text-[#00a884]" />
                  <span>Local ({storageMode})</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-500" />
                  <span>Offline cache</span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title="New Group Chat"
            onClick={() => dispatch(setShowNewGroupModal(true))}
            className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <Users className="w-5 h-5" />
          </button>
          <button
            type="button"
            title="New Direct Chat"
            onClick={() => dispatch(setShowNewChatModal(true))}
            className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <MessageSquarePlus className="w-5 h-5" />
          </button>
          <button
            type="button"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={() => dispatch(toggleTheme())}
            className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            title="Sign Out"
            onClick={handleLogout}
            className="p-2 rounded-full hover:bg-red-500/15 hover:text-red-500 transition cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Offline Outbox Banner */}
      {(!socketConnected || outboxCount > 0) && (
        <div
          className={`px-4 py-2 text-xs flex items-center justify-between ${
            isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-100 text-amber-900'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            {socketConnected
              ? `Syncing ${outboxCount} queued message(s)...`
              : 'Disconnected from local server — cached chats ready'}
          </span>
          {outboxCount > 0 && (
            <span className="font-semibold px-1.5 py-0.5 rounded bg-amber-500/20">
              {outboxCount} queued
            </span>
          )}
        </div>
      )}

      {/* Search Bar */}
      <div className="px-3 py-2 border-b border-black/5 dark:border-white/5">
        <div
          className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg ${
            isDark ? 'bg-[#202c33]' : 'bg-[#f0f2f5]'
          }`}
        >
          <Search className="w-4 h-4 opacity-60 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => dispatch(setSearchQuery(e.target.value))}
            placeholder="Search or start new chat"
            className="w-full bg-transparent text-sm outline-none placeholder:opacity-60"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto">
        {filteredChats.length === 0 ? (
          <div className="p-8 text-center text-sm opacity-65">
            <p className="mb-3">No conversations found.</p>
            <button
              type="button"
              onClick={() => dispatch(setShowNewChatModal(true))}
              className="px-4 py-2 rounded-lg bg-[#00a884] text-white text-xs font-semibold cursor-pointer"
            >
              Start a Chat
            </button>
          </div>
        ) : (
          filteredChats.map((chat) => {
            const isSelected = chat._id === activeChatId;
            const displayName = getChatDisplayName(chat, user._id);
            const avatarColor = getChatAvatarColor(chat, user._id);
            const partner = getDirectPartner(chat, user._id);
            const partnerOnline = partner ? onlineUserIds.includes(partner._id) : false;
            const typingList = (typingByChat[chat._id] || []).filter(
              (t) => t.userId !== user._id
            );

            const latest = chat.latestMessage;
            const isOwnLatest =
              latest && (latest.sender?._id || latest.sender?.id) === user._id;
            const others = chat.participants.filter((p) => p._id !== user._id);
            const allRead =
              latest &&
              others.length > 0 &&
              others.every((p) => latest.readBy?.includes(p._id));
            const anyDelivered =
              latest &&
              others.length > 0 &&
              others.some((p) => latest.deliveredTo?.includes(p._id));

            return (
              <button
                key={chat._id}
                type="button"
                onClick={() => dispatch(setActiveChatId(chat._id))}
                className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition cursor-pointer border-b ${
                  isDark ? 'border-[#202c33]' : 'border-gray-100'
                } ${
                  isSelected
                    ? isDark
                      ? 'bg-[#2a3942]'
                      : 'bg-[#f0f2f5]'
                    : isDark
                    ? 'hover:bg-[#202c33]'
                    : 'hover:bg-[#f5f6f6]'
                }`}
              >
                <Avatar
                  name={displayName}
                  color={avatarColor}
                  isGroup={chat.isGroupChat}
                  online={partnerOnline}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm truncate">{displayName}</span>
                    <span
                      className={`text-[11px] shrink-0 ${
                        chat.unreadCount > 0 ? 'text-[#00a884] font-semibold' : 'opacity-60'
                      }`}
                    >
                      {formatChatListTime(latest?.createdAt || chat.updatedAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <div className="text-xs opacity-70 truncate flex items-center gap-1 min-w-0">
                      {typingList.length > 0 ? (
                        <span className="text-[#00a884] font-medium">
                          {chat.isGroupChat
                            ? `${typingList[0].userName} is typing...`
                            : 'typing...'}
                        </span>
                      ) : latest ? (
                        <>
                          {isOwnLatest && latest.messageType !== 'system' && (
                            <span className="shrink-0">
                              {latest.pending ? (
                                <Clock className="w-3.5 h-3.5" />
                              ) : allRead ? (
                                <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
                              ) : anyDelivered ? (
                                <CheckCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </span>
                          )}
                          <span className="truncate">
                            {chat.isGroupChat && latest.messageType !== 'system'
                              ? `${
                                  isOwnLatest ? 'You' : latest.sender?.name?.split(' ')[0] || 'User'
                                }: `
                              : ''}
                            {latest.attachment && !latest.content
                              ? `📎 ${latest.attachment.name}`
                              : latest.content}
                          </span>
                        </>
                      ) : (
                        <span className="italic opacity-60">No messages yet</span>
                      )}
                    </div>

                    {chat.unreadCount > 0 && (
                      <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#00a884] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
