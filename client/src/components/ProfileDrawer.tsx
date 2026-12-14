import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { updateProfile } from '../store/slices/authSlice';
import { setShowProfileDrawer } from '../store/slices/uiSlice';
import { Avatar } from './Avatar';

const COLORS = [
  '#00a884',
  '#0088cc',
  '#6b5ce7',
  '#e056fd',
  '#eb4d4b',
  '#f0932b',
  '#22a6b3',
  '#6ab04c',
];

export function ProfileDrawer() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user)!;
  const isDark = useAppSelector((s) => s.ui.theme) === 'dark';

  const [name, setName] = useState(user.name);
  const [about, setAbout] = useState(user.about || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor || '#00a884');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await dispatch(updateProfile({ name, about, phone, avatarColor }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-start">
      <div
        className={`w-full max-w-sm h-full flex flex-col shadow-2xl border-r ${
          isDark
            ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
            : 'bg-white border-gray-200 text-[#111b21]'
        }`}
      >
        <div className="h-16 px-4 bg-[#008069] text-white flex items-center justify-between shrink-0">
          <h3 className="font-semibold">Your Profile</h3>
          <button
            type="button"
            onClick={() => dispatch(setShowProfileDrawer(false))}
            className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto">
          <div className="flex flex-col items-center">
            <Avatar name={name} color={avatarColor} size="lg" />
            <div className="text-xs opacity-65 mt-2">{user.email}</div>
          </div>

          <div>
            <label className="block text-xs font-medium opacity-75 mb-2">Avatar Color</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer transition ${
                    avatarColor === c ? 'ring-2 ring-offset-2 ring-[#00a884] scale-110' : ''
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
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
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
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium opacity-75 mb-1">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                isDark ? 'bg-[#202c33] border-[#2a3942]' : 'bg-[#f0f2f5] border-gray-200'
              }`}
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#00a884] hover:bg-[#008f72] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saved ? 'Profile Saved!' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
