import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  LogOut,
  MessageSquare,
  Moon,
  MoreVertical,
  Search,
  Sun,
  User as UserIcon,
  Users,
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
import { setSidebarView, toggleTheme } from '../store/slices/uiSlice';
import { disconnectSocket } from '../services/socket';
import {
  formatChatListTime,
  getChatAvatarColor,
  getChatDisplayName,
  getDirectPartner,
} from '../utils/chatHelpers';
import { Avatar } from './Avatar';
import {
  EditGroupSidebarPanel,
  NewChatSidebarPanel,
  NewGroupSidebarPanel,
  ProfileSidebarPanel,
} from './SidebarPanels';

export function Sidebar() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId, onlineUserIds, typingByChat, searchQuery } = useAppSelector(
    (s) => s.chats
  );
  const outboxCount = useAppSelector((s) => s.messages.outbox.length);
  const { theme, socketConnected, sidebarView } = useAppSelector((s) => s.ui);
  const isDark = theme === 'dark';

  const [menuOpen, setMenuOpen] = useState(false);

  const filteredChats = chats.filter((chat) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const name = getChatDisplayName(chat, user._id).toLowerCase();
    const last = (chat.latestMessage?.content || '').toLowerCase();
    return name.includes(q) || last.includes(q);
  });

  const handleLogout = () => {
    setMenuOpen(false);
    disconnectSocket();
    dispatch(resetChatsState());
    dispatch(resetMessagesState());
    dispatch(logout());
  };

  return (
    <aside
      className={`w-full md:w-[340px] lg:w-[380px] shrink-0 flex flex-col border-r h-full relative ${
        activeChatId && sidebarView === 'chats' ? 'hidden md:flex' : 'flex'
      } ${
        isDark
          ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
          : 'bg-white border-[#e5e7eb] text-[#111827]'
      }`}
    >
      {sidebarView === 'newChat' ? (
        <NewChatSidebarPanel />
      ) : sidebarView === 'newGroup' ? (
        <NewGroupSidebarPanel />
      ) : sidebarView === 'editGroup' ? (
        <EditGroupSidebarPanel />
      ) : sidebarView === 'profile' ? (
        <ProfileSidebarPanel />
      ) : (
        <>
          {/* Top Bar (matching homepage.png) */}
          <header
            className={`h-[68px] px-4 flex items-center justify-between shrink-0 border-b ${
              isDark
                ? 'bg-[#202c33] border-[#2a3942]'
                : 'bg-[#ededed] border-[#e5e7eb]'
            }`}
          >
            <button
              type="button"
              onClick={() => dispatch(setSidebarView('profile'))}
              className="flex items-center gap-3 text-left cursor-pointer hover:opacity-85 transition min-w-0"
              title="Profile"
            >
              <Avatar name={user.name} color={user.avatarColor} size="md" online={socketConnected} />
              <span className="text-[15px] font-medium truncate">{user.name}</span>
            </button>

            <div className="flex items-center gap-1 relative">
              <button
                type="button"
                title="New Chat"
                onClick={() => dispatch(setSidebarView('newChat'))}
                className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <MessageSquare className="w-5 h-5" />
              </button>
              <button
                type="button"
                title="Menu"
                onClick={() => setMenuOpen((v) => !v)}
                className="p-2 rounded-full text-[#54656f] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                  <div
                    className={`absolute right-0 top-11 z-30 w-48 rounded-md shadow-lg border py-1 text-sm ${
                      isDark
                        ? 'bg-[#233138] border-[#2a3942] text-[#e9edef]'
                        : 'bg-white border-gray-200 text-[#111827]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        dispatch(setSidebarView('newChat'));
                      }}
                      className="w-full px-4 py-2 text-left flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 opacity-70" />
                      New Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        dispatch(setSidebarView('newGroup'));
                      }}
                      className="w-full px-4 py-2 text-left flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <Users className="w-4 h-4 opacity-70" />
                      New Group Chat
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        dispatch(setSidebarView('profile'));
                      }}
                      className="w-full px-4 py-2 text-left flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 opacity-70" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        dispatch(toggleTheme());
                      }}
                      className="w-full px-4 py-2 text-left flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      {isDark ? (
                        <Sun className="w-4 h-4 opacity-70" />
                      ) : (
                        <Moon className="w-4 h-4 opacity-70" />
                      )}
                      {isDark ? 'Light Theme' : 'Dark Theme'}
                    </button>
                    <div className="my-1 border-t border-black/10 dark:border-white/10" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-red-600 hover:bg-red-500/10 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          </header>

          {/* Offline Outbox Banner */}
          {(!socketConnected || outboxCount > 0) && (
            <div
              className={`px-4 py-1.5 text-xs flex items-center justify-between ${
                isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-[#fef3c7] text-[#92400e]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                {socketConnected
                  ? `Syncing ${outboxCount} queued message(s)...`
                  : 'Offline cache active'}
              </span>
              {outboxCount > 0 && (
                <span className="font-semibold px-1.5 py-0.5 rounded bg-amber-500/20">
                  {outboxCount} queued
                </span>
              )}
            </div>
          )}

          {/* Search Box (matching homepage.png) */}
          <div className="px-3.5 py-2.5 border-b border-[#e5e7eb] dark:border-[#202c33]">
            <div
              className={`flex items-center gap-2.5 px-3 py-2 rounded border ${
                isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
              }`}
            >
              <Search className="w-4 h-4 opacity-55 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => dispatch(setSearchQuery(e.target.value))}
                placeholder="Search your chats ..."
                className="w-full bg-transparent text-sm outline-none placeholder:opacity-60"
              />
            </div>
          </div>

          {/* Chat List */}
          <div className="flex-1 overflow-y-auto">
            {filteredChats.length === 0 ? (
              <div className="p-8 text-center text-sm opacity-65">
                <p className="mb-3">No chats found.</p>
                <button
                  type="button"
                  onClick={() => dispatch(setSidebarView('newChat'))}
                  className="px-4 py-2 rounded bg-[#1976d2] text-white text-xs font-medium uppercase tracking-wider cursor-pointer"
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
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition cursor-pointer border-b ${
                      isDark ? 'border-[#202c33]' : 'border-[#e5e7eb]'
                    } ${
                      isSelected
                        ? isDark
                          ? 'bg-[#2a3942]'
                          : 'bg-[#f3f4f6]'
                        : isDark
                        ? 'hover:bg-[#202c33]'
                        : 'hover:bg-[#f9fafb]'
                    }`}
                  >
                    <Avatar
                      name={displayName}
                      color={avatarColor}
                      online={partnerOnline}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[15px] truncate">{displayName}</span>
                        <span className="text-xs opacity-70 shrink-0">
                          {formatChatListTime(latest?.createdAt || chat.updatedAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <div className="text-[13px] opacity-75 truncate flex items-center gap-1 min-w-0">
                          {typingList.length > 0 ? (
                            <span className="text-[#1976d2] font-medium">
                              {chat.isGroupChat
                                ? `${typingList[0].userName} is typing...`
                                : 'typing...'}
                            </span>
                          ) : latest ? (
                            <>
                              {isOwnLatest && latest.messageType !== 'system' && (
                                <span className="shrink-0 opacity-75">
                                  {latest.pending ? (
                                    <Clock className="w-3.5 h-3.5" />
                                  ) : allRead ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-[#1976d2]" />
                                  ) : anyDelivered ? (
                                    <CheckCheck className="w-3.5 h-3.5" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                </span>
                              )}
                              <span className="truncate">
                                {latest.messageType !== 'system'
                                  ? `${
                                      isOwnLatest
                                        ? 'You'
                                        : latest.sender?.name || 'User'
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
                          <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#1976d2] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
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
        </>
      )}
    </aside>
  );
}
