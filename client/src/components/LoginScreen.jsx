import { useEffect, useState } from 'react';
import {
  ChefHat,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  LayoutGrid,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserPlus,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../api';

export const LOGIN_PORTALS = [
  {
    id: 'admin',
    path: '/admin-login',
    label: 'Admin',
    title: 'Admin Control Login',
    subtitle: 'System administration, RBAC, staff & security audit',
    icon: ShieldCheck,
    allowedRoles: ['ADMIN'],
    demoUser: 'admin',
    color: 'from-purple-500 to-indigo-600',
    pillActive: 'border-purple-500/50 bg-purple-500/15 text-purple-300',
  },
  {
    id: 'manager',
    path: '/manager-login',
    label: 'Manager',
    title: 'Manager Operations Login',
    subtitle: 'Floor oversight, menu CRUD, stock & sales analytics',
    icon: LayoutGrid,
    allowedRoles: ['ADMIN', 'MANAGER'],
    demoUser: 'manager',
    color: 'from-indigo-500 to-blue-600',
    pillActive: 'border-indigo-500/50 bg-indigo-500/15 text-indigo-300',
  },
  {
    id: 'waiter',
    path: '/waiter-login',
    label: 'Waiter POS',
    title: 'Waiter POS Terminal Login',
    subtitle: 'Dining floor plan, table reservations & KOT ordering',
    icon: ShoppingBag,
    allowedRoles: ['ADMIN', 'MANAGER', 'WAITER'],
    demoUser: 'waiter',
    color: 'from-amber-500 to-orange-600',
    pillActive: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
  },
  {
    id: 'kitchen',
    path: '/kitchen-login',
    label: 'Kitchen KDS',
    title: 'Kitchen Display (KDS) Login',
    subtitle: 'Live KOT queue, prep timers & low-stock kitchen alerts',
    icon: ChefHat,
    allowedRoles: ['ADMIN', 'MANAGER', 'KITCHEN'],
    demoUser: 'kitchen',
    color: 'from-rose-500 to-red-600',
    pillActive: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
  },
  {
    id: 'cashier',
    path: '/cashier-login',
    label: 'Cashier',
    title: 'Cashier & Billing Login',
    subtitle: 'GST checkout, UPI/Card/Cash & 80mm thermal receipts',
    icon: CreditCard,
    allowedRoles: ['ADMIN', 'MANAGER', 'CASHIER'],
    demoUser: 'cashier',
    color: 'from-emerald-500 to-teal-600',
    pillActive: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
  },
  {
    id: 'customer',
    path: '/guest-login',
    label: 'Guest Portal',
    title: 'Guest Dining & Order Login',
    subtitle: 'Digital menu, table booking, live tracking & reviews',
    icon: Sparkles,
    allowedRoles: ['CUSTOMER', 'ADMIN', 'MANAGER'],
    demoUser: 'customer',
    color: 'from-sky-500 to-cyan-600',
    pillActive: 'border-sky-500/50 bg-sky-500/15 text-sky-300',
  },
];

function resolvePortalFromPath(pathname) {
  return LOGIN_PORTALS.find((p) => p.path === pathname) || LOGIN_PORTALS[2]; // default to Waiter/Main or Admin
}

export function LoginScreen({ onAuthSuccess }) {
  const [activePortal, setActivePortal] = useState(() =>
    resolvePortalFromPath(window.location.pathname)
  );
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setActivePortal(resolvePortalFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function selectPortal(portal) {
    setActivePortal(portal);
    setMode('login');
    setError('');
    setUsername('');
    setPassword('');
    if (window.location.pathname !== portal.path) {
      window.history.pushState({}, '', portal.path);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ username, password })
          : await api.register({ name, username, password, phone });

      if (mode === 'login' && !activePortal.allowedRoles.includes(res.user.role)) {
        setError(
          `Account @${res.user.username} (${res.user.role}) cannot access ${activePortal.label}. Switch to the matching login tab above.`
        );
        setLoading(false);
        return;
      }

      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function autofillCurrentPortal() {
    setMode('login');
    setUsername(activePortal.demoUser);
    setPassword('password123');
    setError('');
  }

  const PortalIcon = activePortal.icon;

  return (
    <div className="bg-hospitality-canvas relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10 text-zinc-100">
      <div className="animate-aurora pointer-events-none absolute -top-36 left-1/2 h-[28rem] w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-amber-500/30 via-orange-500/20 to-rose-500/25 blur-[130px]" />
      <div className="animate-aurora-alt pointer-events-none absolute -bottom-32 right-10 h-80 w-80 rounded-full bg-violet-600/20 blur-[120px]" />

      <div className="animate-fade-up relative w-full max-w-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-white shadow-xl shadow-amber-500/30 ring-4 ring-amber-500/15">
            <UtensilsCrossed className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            Darbar-e-Khaas
          </h1>
          <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Live Hospitality OS · Select your portal to sign in
          </div>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
          {LOGIN_PORTALS.map((portal) => {
            const Icon = portal.icon;
            const isSelected = activePortal.id === portal.id;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => selectPortal(portal)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  isSelected
                    ? portal.pillActive
                    : 'border-white/10 bg-zinc-950/80 text-zinc-400 hover:border-white/20 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{portal.label}</span>
              </button>
            );
          })}
        </div>

        <div className="glass-panel mx-auto max-w-md rounded-3xl p-7">
          <div className="mb-5 flex items-center gap-3 border-b border-white/10 pb-4">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activePortal.color} text-white shadow-lg`}
            >
              <PortalIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">{activePortal.title}</h2>
              <p className="text-[11px] text-zinc-400">{activePortal.subtitle}</p>
            </div>
          </div>

          {activePortal.id === 'customer' && (
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/60 p-1.5">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Guest Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'register'
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && activePortal.id === 'customer' && (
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
                placeholder={`e.g. ${activePortal.demoUser}`}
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
              className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${activePortal.color} py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50`}
            >
              {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                ? `Sign In to ${activePortal.label}`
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
                <span>Need demo login credentials for {activePortal.label}?</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHints ? 'rotate-180' : ''}`} />
              </button>

              {showHints && (
                <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/10 bg-black/60 p-3 text-xs">
                  <div>
                    <div className="text-zinc-400">
                      User: <code className="font-mono text-white">{activePortal.demoUser}</code>
                    </div>
                    <div className="text-zinc-400">
                      Pass: <code className="font-mono text-amber-300">password123</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={autofillCurrentPortal}
                    className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-zinc-800"
                  >
                    Autofill
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Route: <code className="font-mono text-zinc-400">{activePortal.path}</code> · JWT &amp; RBAC Protected
        </div>
      </div>
    </div>
  );
}
