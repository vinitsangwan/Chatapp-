import { useEffect, useState } from 'react';
import { Check, Users, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { createGroupChat } from '../store/slices/chatSlice';
import { setShowNewGroupModal } from '../store/slices/uiSlice';
import type { User } from '../types/chat';
import { Avatar } from './Avatar';

export function NewGroupModal() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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

  const toggleUser = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      await dispatch(
        createGroupChat({
          name: name.trim(),
          description: description.trim(),
          userIds: selectedIds,
        })
      );
      dispatch(setShowNewGroupModal(false));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <form
        onSubmit={handleCreate}
        className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border ${
          isDark
            ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
            : 'bg-white border-gray-200 text-[#111b21]'
        }`}
      >
        <div className="bg-[#008069] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            <h3 className="font-semibold">Create Group Chat</h3>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setShowNewGroupModal(false))}
            className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-black/10 dark:border-white/10">
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group Subject (e.g. Weekend Trip)"
            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
            }`}
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Group description (optional)"
            className={`w-full px-3.5 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
              isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
            }`}
          />
        </div>

        <div className="px-4 py-2 text-xs font-semibold opacity-70">
          Select Members ({selectedIds.length} selected)
        </div>

        <div className="max-h-60 overflow-y-auto">
          {users.map((u) => {
            const selected = selectedIds.includes(u._id);
            return (
              <button
                key={u._id}
                type="button"
                onClick={() => toggleUser(u._id)}
                className={`w-full px-4 py-2.5 flex items-center justify-between text-left cursor-pointer border-b ${
                  isDark
                    ? 'border-[#202c33] hover:bg-[#202c33]'
                    : 'border-gray-100 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={u.name} color={u.avatarColor} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{u.name}</div>
                    <div className="text-xs opacity-65 truncate">{u.email}</div>
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    selected
                      ? 'bg-[#00a884] border-[#00a884] text-white'
                      : 'border-gray-400/50'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => dispatch(setShowNewGroupModal(false))}
            className="px-4 py-2 rounded-lg text-sm opacity-75 hover:opacity-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim() || selectedIds.length === 0}
            className="px-5 py-2 rounded-lg bg-[#00a884] hover:bg-[#008f72] text-white text-sm font-semibold disabled:opacity-45 cursor-pointer"
          >
            {submitting ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </form>
    </div>
  );
}
