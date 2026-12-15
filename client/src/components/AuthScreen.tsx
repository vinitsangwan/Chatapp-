import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { clearAuthError, loginUser, registerUser } from '../store/slices/authSlice';

const DEMO_ACCOUNTS = [
  { name: 'Aarav Sharma', email: 'aarav@chatapp.local' },
  { name: 'Priya Nair', email: 'priya@chatapp.local' },
  { name: 'Rohan Kulkarni', email: 'rohan@chatapp.local' },
  { name: 'Ananya Verma', email: 'ananya@chatapp.local' },
];

export function AuthScreen() {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('aarav@chatapp.local');
  const [password, setPassword] = useState('Chat@1234');
  const [showDemo, setShowDemo] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      dispatch(loginUser({ email, password }));
    } else {
      dispatch(registerUser({ name, email, password }));
    }
  };

  const quickLogin = (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Chat@1234');
    dispatch(loginUser({ email: demoEmail, password: 'Chat@1234' }));
  };

  return (
    <div className="min-h-screen w-full bg-[#5c9397] flex flex-col items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[440px] bg-white text-[#1f2937] rounded-sm shadow-[0_8px_30px_rgba(0,0,0,0.18)] px-8 py-9">
        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === 'register' && (
            <div>
              <label className="block text-sm font-medium text-[#222] mb-1.5">Full Name</label>
              <div className="relative">
                <span className="absolute -top-2 left-3 bg-white px-1 text-[11px] text-[#6b7280]">
                  Enter your full name
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-3 rounded border border-[#c4c4c4] focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] text-sm outline-none bg-white text-[#111827]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#222] mb-1.5">Email</label>
            <div className="relative">
              <span className="absolute -top-2 left-3 bg-white px-1 text-[11px] text-[#6b7280]">
                Enter your email
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@chatapp.local"
                className="w-full px-3.5 py-3 rounded border border-[#c4c4c4] focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] text-sm outline-none bg-white text-[#111827]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#222] mb-1.5">Password</label>
            <div className="relative">
              <span className="absolute -top-2 left-3 bg-white px-1 text-[11px] text-[#6b7280]">
                Enter your password
              </span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full px-3.5 py-3 rounded border border-[#c4c4c4] focus:border-[#1976d2] focus:ring-1 focus:ring-[#1976d2] text-sm outline-none bg-white text-[#111827]"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-600 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded bg-[#1976d2] hover:bg-[#1565c0] text-white font-medium text-sm tracking-wider uppercase shadow-[0_2px_6px_rgba(25,118,210,0.4)] transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'PLEASE WAIT...' : mode === 'login' ? 'SIGN IN' : 'SIGN UP'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-[#1f2937]">
          {mode === 'login' ? (
            <>
              <span>Create new account </span>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  dispatch(clearAuthError());
                }}
                className="text-[#1976d2] font-medium hover:underline uppercase text-xs ml-1.5 cursor-pointer"
              >
                SIGNUP
              </button>
            </>
          ) : (
            <>
              <span>Already signed up? </span>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  dispatch(clearAuthError());
                }}
                className="text-[#1976d2] font-medium hover:underline uppercase text-xs ml-1.5 cursor-pointer"
              >
                LOGIN
              </button>
            </>
          )}
        </div>

        {/* Discreet Offline Demo Account Switcher */}
        <div className="mt-5 pt-4 border-t border-gray-100 text-center">
          <button
            type="button"
            onClick={() => setShowDemo((v) => !v)}
            className="text-xs text-[#6b7280] hover:text-[#1976d2] cursor-pointer"
          >
            {showDemo ? 'Hide offline demo accounts' : 'Offline 1-click demo accounts'}
          </button>
          {showDemo && (
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-left">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => quickLogin(acc.email)}
                  disabled={loading}
                  className="px-2.5 py-1.5 rounded border border-gray-200 hover:border-[#1976d2] hover:bg-blue-50/50 transition cursor-pointer"
                >
                  <div className="text-xs font-medium text-gray-800 truncate">{acc.name}</div>
                  <div className="text-[10px] text-gray-500 truncate">{acc.email}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
