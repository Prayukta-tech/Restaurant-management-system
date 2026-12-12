import { useState } from 'react';
import { ChefHat, KeyRound, ShieldCheck, UserPlus, UtensilsCrossed } from 'lucide-react';
import { api } from '../api';

const DEMO_ROLES = [
  { username: 'admin', role: 'ADMIN', label: 'Admin', desc: 'Full system & audit control', color: 'bg-purple-600 hover:bg-purple-700' },
  { username: 'manager', role: 'MANAGER', label: 'Manager', desc: 'Menu, stock & P&L reports', color: 'bg-indigo-600 hover:bg-indigo-700' },
  { username: 'waiter', role: 'WAITER', label: 'Waiter', desc: 'Floor plan & POS ordering', color: 'bg-amber-600 hover:bg-amber-700' },
  { username: 'kitchen', role: 'KITCHEN', label: 'Kitchen (Chef)', desc: 'Live KDS ticket board', color: 'bg-rose-600 hover:bg-rose-700' },
  { username: 'cashier', role: 'CASHIER', label: 'Cashier', desc: 'GST billing & settlement', color: 'bg-emerald-600 hover:bg-emerald-700' },
  { username: 'customer', role: 'CUSTOMER', label: 'Customer', desc: 'Self-service menu & booking', color: 'bg-sky-600 hover:bg-sky-700' },
];

export function LoginScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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

  async function handleDemoLogin(demoUsername) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ username: demoUsername, password: 'password123' });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-950 px-4 py-10 text-stone-100">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-2">
        <div className="flex flex-col justify-between rounded-3xl border border-stone-800 bg-stone-900/90 p-8 shadow-2xl">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-lg">
                <UtensilsCrossed className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-white">
                  The Grand Gourmet
                </h1>
                <p className="text-xs font-medium text-stone-400">
                  3-Tier Enterprise Restaurant Management OS
                </p>
              </div>
            </div>

            <div className="mb-6 flex gap-2 rounded-xl bg-stone-800 p-1">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'login' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
                }`}
              >
                Staff &amp; Guest Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                  mode === 'register' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
                }`}
              >
                Customer Registration
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-2.5 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-300">
                      Full Name
                    </label>
                    <input
                      className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-500 focus:outline-none"
                      placeholder="e.g. Neha Kapoor"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-300">
                      Phone Number
                    </label>
                    <input
                      className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-500 focus:outline-none"
                      placeholder="+91-98XXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-300">
                  Username
                </label>
                <input
                  className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-500 focus:outline-none"
                  placeholder="admin / waiter / kitchen / cashier / customer"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-300">
                  Password
                </label>
                <input
                  type="password"
                  className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3.5 py-2.5 text-sm text-white placeholder-stone-500 focus:border-amber-500 focus:outline-none"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white shadow-lg transition hover:bg-amber-500 disabled:opacity-50"
              >
                {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In to Terminal'
                  : 'Create Guest Account'}
              </button>
            </form>
          </div>

          <div className="mt-6 flex items-center gap-2 border-t border-stone-800 pt-4 text-[11px] text-stone-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Protected by JWT Auth, bcrypt hashing, PostgreSQL 3NF &amp; RBAC middleware
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-stone-800 bg-stone-900/60 p-8">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <ChefHat className="h-4 w-4" /> Quick-Role Demo Switcher
            </div>
            <h2 className="mb-2 text-xl font-bold text-white">
              One-Click RBAC Terminal Launch
            </h2>
            <p className="mb-6 text-xs leading-relaxed text-stone-400">
              Test every role-guarded dashboard immediately. All seeded accounts use password{' '}
              <code className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-amber-300">
                password123
              </code>.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_ROLES.map((item) => (
                <button
                  key={item.username}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(item.username)}
                  className={`flex flex-col items-start rounded-2xl p-4 text-left text-white shadow-md transition ${item.color} disabled:opacity-50`}
                >
                  <span className="text-sm font-bold">{item.label}</span>
                  <span className="mt-0.5 text-[11px] text-white/85">{item.desc}</span>
                  <span className="mt-2 rounded bg-black/25 px-2 py-0.5 font-mono text-[10px]">
                    @{item.username}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-stone-800 bg-stone-950/70 p-4 text-xs text-stone-400">
            <strong className="text-stone-200">Real-Time Socket.io Sync:</strong> Open two
            browser tabs (e.g., <em>Waiter POS</em> and <em>Kitchen KDS</em>) to watch KOT tickets,
            table status changes, and low-stock alerts update instantaneously.
          </div>
        </div>
      </div>
    </div>
  );
}
