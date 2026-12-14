import { useEffect, useState } from 'react';
import { LogOut, Pencil, UserMinus, UserPlus, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  addGroupMember,
  removeChatById,
  removeGroupMember,
  updateGroupChat,
} from '../store/slices/chatSlice';
import { setShowGroupInfoDrawer } from '../store/slices/uiSlice';
import type { User } from '../types/chat';
import { Avatar } from './Avatar';

export function GroupInfoDrawer() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);
  const currentUser = useAppSelector((s) => s.auth.user)!;
  const { chats, activeChatId, onlineUserIds } = useAppSelector((s) => s.chats);
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const chat = chats.find((c) => c._id === activeChatId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(chat?.chatName || '');
  const [description, setDescription] = useState(chat?.description || '');
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);

  useEffect(() => {
    setName(chat?.chatName || '');
    setDescription(chat?.description || '');
  }, [chat?._id, chat?.chatName, chat?.description]);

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

  if (!chat || !chat.isGroupChat) return null;

  const isAdmin = chat.groupAdmins.some((a) => a._id === currentUser._id);
  const participantIds = new Set(chat.participants.map((p) => p._id));
  const nonMembers = availableUsers.filter((u) => !participantIds.has(u._id));

  const saveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatch(updateGroupChat({ chatId: chat._id, name, description }));
    setEditing(false);
  };

  const handleLeave = async () => {
    await dispatch(removeGroupMember({ chatId: chat._id, userId: currentUser._id }));
    dispatch(removeChatById(chat._id));
    dispatch(setShowGroupInfoDrawer(false));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div
        className={`w-full max-w-sm h-full flex flex-col shadow-2xl border-l ${
          isDark
            ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
            : 'bg-white border-gray-200 text-[#111b21]'
        }`}
      >
        <div
          className={`h-16 px-4 flex items-center justify-between shrink-0 ${
            isDark ? 'bg-[#202c33]' : 'bg-[#f0f2f5]'
          }`}
        >
          <h3 className="font-semibold">Group Info</h3>
          <button
            type="button"
            onClick={() => dispatch(setShowGroupInfoDrawer(false))}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="flex flex-col items-center text-center">
            <Avatar name={chat.chatName} color={chat.avatarColor} size="lg" isGroup />
            {!editing ? (
              <>
                <div className="mt-3 flex items-center gap-2">
                  <h4 className="text-lg font-bold">{chat.chatName}</h4>
                  <button
                    type="button"
                    title="Edit group details"
                    onClick={() => setEditing(true)}
                    className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs opacity-70 mt-1">
                  {chat.description || 'Group · ' + chat.participants.length + ' participants'}
                </p>
              </>
            ) : (
              <form onSubmit={saveDetails} className="w-full mt-4 space-y-2 text-left">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${
                    isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
                  }`}
                />
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Group description"
                  className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${
                    isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
                  }`}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="px-3 py-1.5 text-xs opacity-75 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Members List */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-2">
              {chat.participants.length} Participants
            </div>
            <div className="space-y-1">
              {chat.participants.map((member) => {
                const memberIsAdmin = chat.groupAdmins.some((a) => a._id === member._id);
                const isSelf = member._id === currentUser._id;
                return (
                  <div
                    key={member._id}
                    className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={member.name}
                        color={member.avatarColor}
                        size="sm"
                        online={onlineUserIds.includes(member._id)}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {member.name} {isSelf ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] opacity-65 truncate">
                          {member.about || member.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {memberIsAdmin && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#00a884]/15 text-[#00a884] font-semibold">
                          Admin
                        </span>
                      )}
                      {isAdmin && !isSelf && (
                        <button
                          type="button"
                          title="Remove from group"
                          onClick={() =>
                            dispatch(removeGroupMember({ chatId: chat._id, userId: member._id }))
                          }
                          className="p-1 text-red-500 hover:bg-red-500/10 rounded cursor-pointer"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add Members (Admin only) */}
          {isAdmin && nonMembers.length > 0 && (
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider opacity-60 mb-2">
                Add Members
              </div>
              <div className="space-y-1">
                {nonMembers.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => dispatch(addGroupMember({ chatId: chat._id, userId: u._id }))}
                    className="w-full flex items-center justify-between py-2 px-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={u.name} color={u.avatarColor} size="sm" />
                      <span className="text-sm truncate">{u.name}</span>
                    </div>
                    <UserPlus className="w-4 h-4 text-[#00a884] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Leave Group */}
          <button
            type="button"
            onClick={handleLeave}
            className="w-full py-2.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave Group
          </button>
        </div>
      </div>
    </div>
  );
}
