import { useState } from 'react';
import { ChevronDown, Eye, EyeOff, KeyRound, ShieldCheck, UserPlus, UtensilsCrossed } from 'lucide-react';
import { api } from '../api';

const DEMO_ACCOUNTS = [
  { username: 'admin', role: 'Admin' },
  { username: 'manager', role: 'Manager' },
  { username: 'waiter', role: 'Waiter' },
  { username: 'kitchen', role: 'Kitchen' },
  { username: 'cashier', role: 'Cashier' },
  { username: 'customer', role: 'Guest' },
];

export function LoginScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ username, password })
          : await api.register({ name, username, password, phone });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillCredentials(demoUsername) {
    setMode('login');
    setUsername(demoUsername);
    setPassword('password123');
    setError('');
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#050507] px-4 py-10 text-zinc-100">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full bg-amber-500/15 blur-[140px]" />

      <div className="relative w-full max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xl shadow-amber-500/25">
            <UtensilsCrossed className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            The Grand Gourmet
          </h1>
          <p className="mt-1 text-xs font-medium text-zinc-400">
            Connaught Place · Fine Indian Dining &amp; Hospitality OS
          </p>
        </div>

        <div className="glass-panel rounded-3xl p-7">
          <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/60 p-1.5">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Full Name
                  </label>
                  <input
                    className="input-dark w-full rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="Neha Kapoor"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                    Phone Number
                  </label>
                  <input
                    className="input-dark w-full rounded-xl px-3.5 py-2.5 text-sm"
                    placeholder="+91-98XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Username
              </label>
              <input
                className="input-dark w-full rounded-xl px-3.5 py-2.5 text-sm"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-dark w-full rounded-xl py-2.5 pl-3.5 pr-10 text-sm"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-2.5 text-zinc-500 hover:text-zinc-200"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-3 text-sm font-bold text-white shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {loading
                ? 'Signing in...'
                : mode === 'login'
                ? 'Sign In to Website'
                : 'Create Guest Account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setShowHints((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                <span>Need demo login credentials?</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHints ? 'rotate-180' : ''}`} />
              </button>

              {showHints && (
                <div className="mt-3 rounded-2xl border border-white/10 bg-black/60 p-3">
                  <div className="mb-2 text-[11px] text-zinc-400">
                    Click to autofill (password:{' '}
                    <code className="font-mono text-amber-300">password123</code>):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <button
                        key={acc.username}
                        type="button"
                        onClick={() => fillCredentials(acc.username)}
                        className="rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 transition hover:border-amber-500/50 hover:text-white"
                      >
                        {acc.role} <span className="font-mono text-zinc-500">@{acc.username}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Protected by JWT Authentication &amp; Role-Based Access Control
        </div>
      </div>
    </div>
  );
}
