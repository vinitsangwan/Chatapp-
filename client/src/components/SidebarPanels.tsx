import { useEffect, useState } from 'react';
import { ArrowLeft, Check, LogOut, Minus, Plus, Search, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { updateProfile } from '../store/slices/authSlice';
import {
  accessDirectChat,
  addGroupMember,
  createGroupChat,
  removeChatById,
  removeGroupMember,
  updateGroupChat,
} from '../store/slices/chatSlice';
import { setSidebarView } from '../store/slices/uiSlice';
import type { User } from '../types/chat';
import { Avatar } from './Avatar';

const AVATAR_COLORS = [
  '#bdbdbd',
  '#0089a7',
  '#1976d2',
  '#00a884',
  '#6b5ce7',
  '#eb4d4b',
  '#f0932b',
  '#6ab04c',
];

function PanelHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="h-[76px] px-5 bg-[#0089a7] text-white flex items-center gap-5 shrink-0">
      <button
        type="button"
        onClick={onBack}
        className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer transition"
        title="Back"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
    </div>
  );
}

export function NewChatSidebarPanel() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const onlineUserIds = useAppSelector((s) => s.chats.onlineUserIds);
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const data = await apiRequest<{ users: User[] }>(
          `/users?search=${encodeURIComponent(query)}`,
          { token }
        );
        if (active) setUsers(data.users);
      } catch {
        if (active) setUsers([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [query, token]);

  const handleOpenChat = async (userId: string) => {
    await dispatch(accessDirectChat(userId));
    dispatch(setSidebarView('chats'));
  };

  return (
    <div
      className={`flex flex-col h-full ${
        isDark ? 'bg-[#111b21] text-[#e9edef]' : 'bg-[#ededed] text-[#111827]'
      }`}
    >
      <PanelHeader title="Start New Chat" onBack={() => dispatch(setSidebarView('chats'))} />

      <div className="p-3.5">
        <div
          className={`relative flex items-center rounded border px-3 py-2 ${
            isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
          }`}
        >
          <span
            className={`absolute -top-2 left-2.5 px-1 text-[11px] ${
              isDark ? 'bg-[#202c33] text-[#8696a0]' : 'bg-[#ededed] text-[#6b7280]'
            }`}
          >
            Search user ...
          </span>
          <Search className="w-4 h-4 opacity-60 mr-2 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or email"
            className="w-full bg-transparent text-sm outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {loading ? (
          <div className="p-6 text-center text-xs opacity-65">Searching local users...</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-center text-xs opacity-65">No users found.</div>
        ) : (
          users.map((u) => (
            <button
              key={u._id}
              type="button"
              onClick={() => handleOpenChat(u._id)}
              className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between text-left transition cursor-pointer ${
                isDark ? 'hover:bg-[#202c33]' : 'hover:bg-white/70'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  name={u.name}
                  color={u.avatarColor}
                  size="sm"
                  online={onlineUserIds.includes(u._id)}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{u.name}</div>
                  <div className="text-xs opacity-65 truncate">{u.about || u.email}</div>
                </div>
              </div>
              <Plus className="w-4 h-4 opacity-70 shrink-0" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function NewGroupSidebarPanel() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const currentUser = useAppSelector((s) => s.auth.user)!;
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) return;
      try {
        const data = await apiRequest<{ users: User[] }>('/users', { token });
        if (active) setUsers(data.users);
      } catch {
        if (active) setUsers([]);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const selectedIds = new Set(selectedUsers.map((u) => u._id));
  const addableUsers = users.filter((u) => {
    if (selectedIds.has(u._id)) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedUsers.length === 0) return;
    setSubmitting(true);
    try {
      await dispatch(
        createGroupChat({
          name: name.trim(),
          userIds: selectedUsers.map((u) => u._id),
        })
      );
      dispatch(setSidebarView('chats'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleCreate}
      className={`flex flex-col h-full ${
        isDark ? 'bg-[#111b21] text-[#e9edef]' : 'bg-[#ededed] text-[#111827]'
      }`}
    >
      <PanelHeader title="Create New Group Chat" onBack={() => dispatch(setSidebarView('chats'))} />

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Group Name Field */}
        <div
          className={`relative rounded border px-3 py-2.5 ${
            isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
          }`}
        >
          <span
            className={`absolute -top-2 left-2.5 px-1 text-[11px] ${
              isDark ? 'bg-[#202c33] text-[#8696a0]' : 'bg-[#ededed] text-[#6b7280]'
            }`}
          >
            Enter name ...
          </span>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>

        {/* Selected Users List */}
        <div>
          <div className="text-xs font-medium opacity-75 mb-1.5">Users</div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            <div className="px-2 py-1.5 flex items-center gap-3 opacity-80">
              <Avatar name={currentUser.name} color={currentUser.avatarColor} size="sm" />
              <span className="text-sm truncate">{currentUser.name} (You)</span>
            </div>
            {selectedUsers.map((u) => (
              <div
                key={u._id}
                className="px-2 py-1.5 flex items-center justify-between rounded hover:bg-black/5 dark:hover:bg-white/5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={u.name} color={u.avatarColor} size="sm" />
                  <span className="text-sm truncate">{u.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUsers((prev) => prev.filter((x) => x._id !== u._id))}
                  className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  title="Remove"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Search user to add */}
        <div
          className={`relative flex items-center rounded border px-3 py-2 ${
            isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
          }`}
        >
          <span
            className={`absolute -top-2 left-2.5 px-1 text-[11px] ${
              isDark ? 'bg-[#202c33] text-[#8696a0]' : 'bg-[#ededed] text-[#6b7280]'
            }`}
          >
            Search user to add ...
          </span>
          <Search className="w-4 h-4 opacity-60 mr-2 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search user"
            className="w-full bg-transparent text-sm outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Addable Users */}
        <div className="space-y-1 max-h-44 overflow-y-auto">
          {addableUsers.map((u) => (
            <button
              key={u._id}
              type="button"
              onClick={() => setSelectedUsers((prev) => [...prev, u])}
              className="w-full px-2 py-1.5 flex items-center justify-between rounded hover:bg-white/70 dark:hover:bg-[#202c33] cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={u.name} color={u.avatarColor} size="sm" />
                <span className="text-sm truncate">{u.name}</span>
              </div>
              <Plus className="w-4 h-4 opacity-75 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 flex justify-center">
        <button
          type="submit"
          disabled={submitting || !name.trim() || selectedUsers.length === 0}
          className="px-6 py-2.5 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-medium tracking-wider uppercase shadow-md disabled:opacity-45 cursor-pointer"
        >
          {submitting ? 'CREATING...' : 'CREATE GROUP CHAT'}
        </button>
      </div>
    </form>
  );
}

export function EditGroupSidebarPanel() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const currentUser = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId } = useAppSelector((s) => s.chats);
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const chat = chats.find((c) => c._id === activeChatId);
  const [name, setName] = useState(chat?.chatName || '');
  const [query, setQuery] = useState('');
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);

  useEffect(() => {
    setName(chat?.chatName || '');
  }, [chat?._id, chat?.chatName]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token) return;
      try {
        const data = await apiRequest<{ users: User[] }>('/users', { token });
        if (active) setAvailableUsers(data.users);
      } catch {
        // ignore
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

  if (!chat || !chat.isGroupChat) {
    dispatch(setSidebarView('chats'));
    return null;
  }

  const isAdmin = chat.groupAdmins.some((a) => a._id === currentUser._id);
  const participantIds = new Set(chat.participants.map((p) => p._id));
  const nonMembers = availableUsers.filter((u) => {
    if (participantIds.has(u._id)) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
  });

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await dispatch(updateGroupChat({ chatId: chat._id, name: name.trim() }));
  };

  const handleLeave = async () => {
    await dispatch(removeGroupMember({ chatId: chat._id, userId: currentUser._id }));
    dispatch(removeChatById(chat._id));
    dispatch(setSidebarView('chats'));
  };

  return (
    <div
      className={`flex flex-col h-full ${
        isDark ? 'bg-[#111b21] text-[#e9edef]' : 'bg-[#ededed] text-[#111827]'
      }`}
    >
      <PanelHeader title="Edit Group Chat" onBack={() => dispatch(setSidebarView('chats'))} />

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Rename Group */}
        <form onSubmit={handleRename} className="flex items-center gap-2">
          <div
            className={`relative flex-1 rounded border px-3 py-2 ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
            }`}
          >
            <span
              className={`absolute -top-2 left-2.5 px-1 text-[11px] ${
                isDark ? 'bg-[#202c33] text-[#8696a0]' : 'bg-[#ededed] text-[#6b7280]'
              }`}
            >
              Group name
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            title="Save group name"
            className="p-2.5 rounded bg-[#1976d2] text-white hover:bg-[#1565c0] cursor-pointer"
          >
            <Check className="w-4 h-4" />
          </button>
        </form>

        {/* Remove user / Members */}
        <div>
          <div className="text-xs font-medium opacity-75 mb-1.5">
            {isAdmin ? 'Remove user' : 'Members'} ({chat.participants.length})
          </div>
          <div className="space-y-1 max-h-44 overflow-y-auto">
            {chat.participants.map((member) => {
              const isSelf = member._id === currentUser._id;
              const memberIsAdmin = chat.groupAdmins.some((a) => a._id === member._id);
              return (
                <div
                  key={member._id}
                  className="px-2 py-1.5 flex items-center justify-between rounded hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={member.name} color={member.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm truncate">
                        {member.name} {isSelf ? '(You)' : ''}
                      </div>
                      {memberIsAdmin && (
                        <div className="text-[10px] text-[#0089a7] font-semibold">Admin</div>
                      )}
                    </div>
                  </div>
                  {isAdmin && !isSelf && (
                    <button
                      type="button"
                      title="Remove from group"
                      onClick={() =>
                        dispatch(removeGroupMember({ chatId: chat._id, userId: member._id }))
                      }
                      className="p-1 opacity-70 hover:text-red-500 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Add user (admin only) */}
        {isAdmin && (
          <div>
            <div className="text-xs font-medium opacity-75 mb-2">Add user</div>
            <div
              className={`relative flex items-center rounded border px-3 py-2 mb-2 ${
                isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
              }`}
            >
              <span
                className={`absolute -top-2 left-2.5 px-1 text-[11px] ${
                  isDark ? 'bg-[#202c33] text-[#8696a0]' : 'bg-[#ededed] text-[#6b7280]'
                }`}
              >
                Search user ...
              </span>
              <Search className="w-4 h-4 opacity-60 mr-2 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search user"
                className="w-full bg-transparent text-sm outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-1 max-h-40 overflow-y-auto">
              {nonMembers.map((u) => (
                <button
                  key={u._id}
                  type="button"
                  onClick={() => dispatch(addGroupMember({ chatId: chat._id, userId: u._id }))}
                  className="w-full px-2 py-1.5 flex items-center justify-between rounded hover:bg-white/70 dark:hover:bg-[#202c33] cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={u.name} color={u.avatarColor} size="sm" />
                    <span className="text-sm truncate">{u.name}</span>
                  </div>
                  <Plus className="w-4 h-4 opacity-75 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={handleLeave}
          className="w-full py-2 rounded border border-red-400/50 text-red-600 hover:bg-red-500/10 text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Leave Group
        </button>
      </div>
    </div>
  );
}

export function ProfileSidebarPanel() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const [name, setName] = useState(user.name);
  const [about, setAbout] = useState(user.about || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#bdbdbd');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatch(updateProfile({ name, about, phone, avatarColor }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div
      className={`flex flex-col h-full ${
        isDark ? 'bg-[#111b21] text-[#e9edef]' : 'bg-[#ededed] text-[#111827]'
      }`}
    >
      <PanelHeader title="Profile" onBack={() => dispatch(setSidebarView('chats'))} />

      <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
        <div className="flex flex-col items-center py-2">
          <Avatar name={name} color={avatarColor} size="lg" />
          <span className="text-xs opacity-65 mt-2">{user.email}</span>
        </div>

        <div>
          <div className="text-xs font-medium opacity-75 mb-2">Avatar Color</div>
          <div className="flex flex-wrap gap-2">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAvatarColor(c)}
                className={`w-7 h-7 rounded-full cursor-pointer transition ${
                  avatarColor === c ? 'ring-2 ring-offset-2 ring-[#1976d2] scale-110' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium opacity-75 mb-1">Display Name</label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`w-full px-3 py-2 rounded border text-sm outline-none ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
            }`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium opacity-75 mb-1">About</label>
          <input
            type="text"
            maxLength={160}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            className={`w-full px-3 py-2 rounded border text-sm outline-none ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
            }`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium opacity-75 mb-1">Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={`w-full px-3 py-2 rounded border text-sm outline-none ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-[#c4c4c4]'
            }`}
          />
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white text-xs font-medium uppercase tracking-wider shadow cursor-pointer"
        >
          {saved ? 'SAVED!' : 'SAVE PROFILE'}
        </button>
      </form>
    </div>
  );
}
