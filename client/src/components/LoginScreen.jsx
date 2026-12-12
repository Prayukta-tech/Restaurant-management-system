import { useState } from 'react';
import {
  ArrowRight,
  ChefHat,
  CreditCard,
  KeyRound,
  LayoutGrid,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserPlus,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../api';

const DEMO_ROLES = [
  {
    username: 'admin',
    role: 'ADMIN',
    label: 'Admin',
    desc: 'Full system, RBAC & audit control',
    icon: ShieldCheck,
    accent: 'hover:border-purple-500/60 hover:bg-purple-500/10',
    iconBg: 'bg-purple-500/15 text-purple-400',
  },
  {
    username: 'manager',
    role: 'MANAGER',
    label: 'Manager',
    desc: 'Menu, stock & P&L analytics',
    icon: LayoutGrid,
    accent: 'hover:border-indigo-500/60 hover:bg-indigo-500/10',
    iconBg: 'bg-indigo-500/15 text-indigo-400',
  },
  {
    username: 'waiter',
    role: 'WAITER',
    label: 'Waiter',
    desc: 'Floor plan & POS order taking',
    icon: ShoppingBag,
    accent: 'hover:border-amber-500/60 hover:bg-amber-500/10',
    iconBg: 'bg-amber-500/15 text-amber-400',
  },
  {
    username: 'kitchen',
    role: 'KITCHEN',
    label: 'Kitchen (Chef)',
    desc: 'Live KDS ticket board & timers',
    icon: ChefHat,
    accent: 'hover:border-rose-500/60 hover:bg-rose-500/10',
    iconBg: 'bg-rose-500/15 text-rose-400',
  },
  {
    username: 'cashier',
    role: 'CASHIER',
    label: 'Cashier',
    desc: 'GST billing & 80mm thermal print',
    icon: CreditCard,
    accent: 'hover:border-emerald-500/60 hover:bg-emerald-500/10',
    iconBg: 'bg-emerald-500/15 text-emerald-400',
  },
  {
    username: 'customer',
    role: 'CUSTOMER',
    label: 'Guest Portal',
    desc: 'Self-service menu & booking',
    icon: Sparkles,
    accent: 'hover:border-sky-500/60 hover:bg-sky-500/10',
    iconBg: 'bg-sky-500/15 text-sky-400',
  },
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050507] px-4 py-12 text-zinc-100">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-amber-600/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-orange-600/10 blur-[130px]" />

      <div className="relative grid w-full max-w-6xl gap-8 lg:grid-cols-12">
        <div className="glass-panel flex flex-col justify-between rounded-3xl p-8 lg:col-span-6">
          <div>
            <div className="mb-7 flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xl shadow-amber-500/25">
                  <UtensilsCrossed className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                    The Grand Gourmet
                  </h1>
                  <p className="text-xs font-medium text-zinc-400">
                    Connaught Place · Fine Indian Dining &amp; POS
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                System Online
              </span>
            </div>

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
                Staff &amp; Guest Sign In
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
                Guest Registration
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs font-semibold text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Username
                </label>
                <input
                  className="input-dark w-full rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="admin / waiter / kitchen / cashier / customer"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Password
                </label>
                <input
                  type="password"
                  className="input-dark w-full rounded-xl px-3.5 py-2.5 text-sm"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-3 text-sm font-bold text-white shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-50"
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

          <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-zinc-400">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              JWT Auth · bcrypt · PostgreSQL 3NF
            </span>
            <span className="font-mono text-zinc-500">v2.0 POS</span>
          </div>
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-3xl p-8 lg:col-span-6">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <ChefHat className="h-3.5 w-3.5" /> One-Click Terminal Launch
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold text-white">
              Role-Based Workspace Switcher
            </h2>
            <p className="mt-1.5 mb-6 text-xs leading-relaxed text-zinc-400">
              Launch any operational terminal instantly. Demo accounts share password{' '}
              <code className="rounded-md border border-white/10 bg-black px-2 py-0.5 font-mono text-amber-300">
                password123
              </code>.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {DEMO_ROLES.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.username}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(item.username)}
                    className={`group flex items-start gap-3.5 rounded-2xl border border-white/10 bg-zinc-950/80 p-4 text-left transition-all ${item.accent} disabled:opacity-50`}
                  >
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconBg}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{item.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-400">{item.desc}</p>
                      <span className="mt-2 inline-block font-mono text-[10px] text-zinc-500">
                        @{item.username}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-black/60 p-4 text-xs leading-relaxed text-zinc-400">
            <strong className="text-zinc-200">Real-Time Socket.io Sync:</strong> Open{' '}
            <em>Waiter POS</em> and <em>Kitchen KDS</em> side-by-side to experience sub-100ms live
            ticket routing, table locking, and GST billing.
          </div>
        </div>
      </div>
    </div>
  );
}
