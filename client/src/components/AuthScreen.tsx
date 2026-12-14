import { useState } from 'react';
import { Lock, MessageSquare, ShieldCheck, UserPlus, WifiOff } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { clearAuthError, loginUser, registerUser } from '../store/slices/authSlice';

const DEMO_ACCOUNTS = [
  { name: 'Aarav Sharma', email: 'aarav@chatapp.local', role: 'Group Admin' },
  { name: 'Priya Nair', email: 'priya@chatapp.local', role: 'UI/UX' },
  { name: 'Rohan Kulkarni', email: 'rohan@chatapp.local', role: 'Backend' },
  { name: 'Ananya Verma', email: 'ananya@chatapp.local', role: 'Member' },
];

export function AuthScreen() {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);
  const theme = useAppSelector((s) => s.ui.theme);
  const isDark = theme === 'dark';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('aarav@chatapp.local');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('Chat@1234');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      dispatch(loginUser({ email, password }));
    } else {
      dispatch(registerUser({ name, email, phone, password }));
    }
  };

  const quickLogin = (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Chat@1234');
    dispatch(loginUser({ email: demoEmail, password: 'Chat@1234' }));
  };

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center justify-center p-4 overflow-y-auto ${
        isDark ? 'bg-[#0b141a] text-[#e9edef]' : 'bg-[#eae6df] text-[#111b21]'
      }`}
    >
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-2xl overflow-hidden shadow-2xl border border-black/10 dark:border-white/10">
        {/* Left Brand Panel */}
        <div className="bg-[#008069] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">ChatApp</h1>
                <p className="text-xs text-white/80">Offline-First MERN Messaging</p>
              </div>
            </div>

            <h2 className="text-xl font-semibold mb-3">
              WhatsApp-style messaging without internet
            </h2>
            <p className="text-sm text-white/85 leading-relaxed mb-6">
              Built with React, TypeScript, Redux Toolkit, Express, Node.js, Mongoose/Local
              Persistence, Socket.IO, and JWT authentication. Works 100% locally on your machine or
              offline LAN.
            </p>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5 bg-white/10 rounded-lg px-3 py-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>Zero internet or cloud dependencies required</span>
              </div>
              <div className="flex items-center gap-2.5 bg-white/10 rounded-lg px-3 py-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>JWT auth + individual &amp; group chats + read receipts</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15">
            <p className="text-xs uppercase tracking-wider text-white/75 mb-2.5 font-semibold">
              1-Click Offline Demo Accounts (Password: Chat@1234)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => quickLogin(acc.email)}
                  disabled={loading}
                  className="text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-semibold truncate">{acc.name}</div>
                  <div className="text-[11px] text-white/75 truncate">{acc.role}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className={`p-8 ${isDark ? 'bg-[#111b21]' : 'bg-white'}`}>
          <div className="flex gap-2 mb-6 p-1 rounded-lg bg-black/5 dark:bg-white/5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                dispatch(clearAuthError());
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'login'
                  ? 'bg-[#00a884] text-white shadow-sm'
                  : 'text-[#667781] dark:text-[#8696a0]'
              }`}
            >
              <Lock className="w-4 h-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                dispatch(clearAuthError());
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === 'register'
                  ? 'bg-[#00a884] text-white shadow-sm'
                  : 'text-[#667781] dark:text-[#8696a0]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium mb-1 opacity-75">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kabir Joshi"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                    isDark
                      ? 'bg-[#202c33] border-[#2a3942] text-white'
                      : 'bg-[#f0f2f5] border-gray-200 text-gray-900'
                  }`}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1 opacity-75">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@chatapp.local"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                  isDark
                    ? 'bg-[#202c33] border-[#2a3942] text-white'
                    : 'bg-[#f0f2f5] border-gray-200 text-gray-900'
                }`}
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium mb-1 opacity-75">
                  Phone (optional)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 00000"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                    isDark
                      ? 'bg-[#202c33] border-[#2a3942] text-white'
                      : 'bg-[#f0f2f5] border-gray-200 text-gray-900'
                  }`}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1 opacity-75">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-[#00a884] ${
                  isDark
                    ? 'bg-[#202c33] border-[#2a3942] text-white'
                    : 'bg-[#f0f2f5] border-gray-200 text-gray-900'
                }`}
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#00a884] hover:bg-[#008f72] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In Offline'
                : 'Register & Start Chatting'}
            </button>
          </form>

          <p className="mt-6 text-xs text-center text-[#667781] dark:text-[#8696a0]">
            Tip: Open a second browser window or incognito tab and sign in as Priya to watch
            real-time chats, typing, and blue read receipts offline.
          </p>
        </div>
      </div>
    </div>
  );
}
