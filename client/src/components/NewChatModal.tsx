import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { accessDirectChat } from '../store/slices/chatSlice';
import { setShowNewChatModal } from '../store/slices/uiSlice';
import type { User } from '../types/chat';
import { Avatar } from './Avatar';

export function NewChatModal() {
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

  const startChat = async (userId: string) => {
    await dispatch(accessDirectChat(userId));
    dispatch(setShowNewChatModal(false));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border ${
          isDark
            ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
            : 'bg-white border-gray-200 text-[#111b21]'
        }`}
      >
        <div className="bg-[#008069] text-white px-5 py-4 flex items-center justify-between">
          <h3 className="font-semibold">New Individual Chat</h3>
          <button
            type="button"
            onClick={() => dispatch(setShowNewChatModal(false))}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 border-b border-black/10 dark:border-white/10">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
              isDark ? 'bg-[#202c33]' : 'bg-[#f0f2f5]'
            }`}
          >
            <Search className="w-4 h-4 opacity-60" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search local users by name or email..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="p-6 text-center text-xs opacity-65">Searching local users...</div>
          ) : users.length === 0 ? (
            <div className="p-6 text-center text-xs opacity-65">No matching users found.</div>
          ) : (
            users.map((u) => (
              <button
                key={u._id}
                type="button"
                onClick={() => startChat(u._id)}
                className={`w-full px-4 py-3 flex items-center gap-3 text-left transition cursor-pointer border-b ${
                  isDark
                    ? 'border-[#202c33] hover:bg-[#202c33]'
                    : 'border-gray-100 hover:bg-gray-50'
                }`}
              >
                <Avatar
                  name={u.name}
                  color={u.avatarColor}
                  online={onlineUserIds.includes(u._id)}
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{u.name}</div>
                  <div className="text-xs opacity-65 truncate">{u.about || u.email}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
