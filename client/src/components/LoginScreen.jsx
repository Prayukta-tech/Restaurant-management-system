import { useEffect, useState } from 'react';
import {
  ChefHat,
  ChevronDown,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  LayoutGrid,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserPlus,
  UtensilsCrossed,
} from 'lucide-react';
import { api, formatTime12h } from '../api';

export const LOGIN_PORTALS = [
  {
    id: 'admin',
    path: '/admin-login',
    label: 'Admin',
    title: 'Admin Control Login',
    tagline: 'Royal command — RBAC, staff governance & security audit',
    icon: ShieldCheck,
    allowedRoles: ['ADMIN'],
    demoUser: 'admin',
    btnGradient: 'from-[#F59E0B] via-[#D97706] to-[#B45309]',
    pillActive: 'border-[#FDE68A]/60 bg-amber-500/20 text-[#FDE68A] shadow-[0_0_22px_rgba(245,158,11,0.3)]',
    ambientGlow: 'from-amber-500/30 via-yellow-500/15 to-orange-700/20',
  },
  {
    id: 'manager',
    path: '/manager-login',
    label: 'Manager',
    title: 'Manager Operations Login',
    tagline: 'Evening oversight — Inventory, menu curation & P&L',
    icon: LayoutGrid,
    allowedRoles: ['ADMIN', 'MANAGER'],
    demoUser: 'manager',
    btnGradient: 'from-[#F59E0B] via-[#EA580C] to-[#C2410C]',
    pillActive: 'border-amber-400/60 bg-amber-600/20 text-amber-200 shadow-[0_0_22px_rgba(217,119,6,0.3)]',
    ambientGlow: 'from-amber-400/25 via-orange-600/20 to-amber-900/20',
  },
  {
    id: 'waiter',
    path: '/waiter-login',
    label: 'Waiter POS',
    title: 'Waiter POS Terminal Login',
    tagline: 'Ready for dinner rush — Dining floor & KOT routing',
    icon: ShoppingBag,
    allowedRoles: ['ADMIN', 'MANAGER', 'WAITER'],
    demoUser: 'waiter',
    btnGradient: 'from-[#F59E0B] to-[#EA580C]',
    pillActive: 'border-amber-500/60 bg-amber-500/20 text-amber-200 shadow-[0_0_22px_rgba(245,158,11,0.32)]',
    ambientGlow: 'from-amber-500/30 via-orange-500/20 to-amber-800/20',
  },
  {
    id: 'kitchen',
    path: '/kitchen-login',
    label: 'Kitchen KDS',
    title: 'Kitchen Display (KDS) Login',
    tagline: 'Fire on the pass — Live KOT queue & prep timers',
    icon: ChefHat,
    allowedRoles: ['ADMIN', 'MANAGER', 'KITCHEN'],
    demoUser: 'kitchen',
    btnGradient: 'from-[#EA580C] via-[#DC2626] to-[#991B1B]',
    pillActive: 'border-orange-400/60 bg-orange-600/25 text-orange-200 shadow-[0_0_22px_rgba(234,88,12,0.35)]',
    ambientGlow: 'from-orange-500/35 via-red-600/20 to-amber-700/20',
  },
  {
    id: 'cashier',
    path: '/cashier-login',
    label: 'Cashier',
    title: 'Cashier & Billing Login',
    tagline: 'Swift settlement — GST invoicing & 80mm thermal receipts',
    icon: CreditCard,
    allowedRoles: ['ADMIN', 'MANAGER', 'CASHIER'],
    demoUser: 'cashier',
    btnGradient: 'from-[#D97706] via-[#B45309] to-[#EA580C]',
    pillActive: 'border-emerald-400/50 bg-emerald-600/15 text-amber-200 shadow-[0_0_20px_rgba(16,185,129,0.25)]',
    ambientGlow: 'from-amber-500/25 via-emerald-600/15 to-orange-700/20',
  },
  {
    id: 'customer',
    path: '/guest-login',
    label: 'Guest Portal',
    title: 'Guest Dining & Order Login',
    tagline: 'Atithi Devo Bhava — Reserve tables, dine & track live',
    icon: Sparkles,
    allowedRoles: ['CUSTOMER', 'ADMIN', 'MANAGER'],
    demoUser: 'customer',
    btnGradient: 'from-[#F59E0B] via-[#EA580C] to-[#9F1239]',
    pillActive: 'border-rose-400/55 bg-rose-900/35 text-[#FDE68A] shadow-[0_0_22px_rgba(190,18,60,0.32)]',
    ambientGlow: 'from-rose-700/30 via-amber-500/20 to-rose-950/30',
  },
];

const EMBER_PARTICLES = [
  { left: '10%', bottom: '10%', size: 4, dur: '8.5s', delay: '0s' },
  { left: '22%', bottom: '20%', size: 3, dur: '11s', delay: '1.4s' },
  { left: '36%', bottom: '8%', size: 5, dur: '9.5s', delay: '2.8s' },
  { left: '52%', bottom: '14%', size: 3, dur: '10s', delay: '0.7s' },
  { left: '66%', bottom: '16%', size: 4, dur: '12s', delay: '2.1s' },
  { left: '78%', bottom: '10%', size: 3, dur: '8.5s', delay: '3.9s' },
  { left: '89%', bottom: '22%', size: 5, dur: '11.5s', delay: '1.1s' },
];

function MughalCornerMotif({ className = '' }) {
  return (
    <svg viewBox="0 0 180 180" fill="none" aria-hidden="true" className={`pointer-events-none select-none ${className}`}>
      <path
        d="M8 172 C8 85 45 35 172 8 M28 172 C28 100 60 56 172 28 M8 130 C35 110 55 85 68 55 C85 42 110 28 145 14"
        stroke="#FDE68A"
        strokeWidth="1"
        strokeOpacity="0.5"
      />
      <path
        d="M16 152 Q52 140 62 104 Q72 68 108 58 Q144 48 156 16"
        stroke="#F59E0B"
        strokeWidth="0.9"
        strokeDasharray="3 4"
        strokeOpacity="0.55"
      />
      <circle cx="52" cy="52" r="14" stroke="#FDE68A" strokeWidth="0.8" strokeOpacity="0.4" />
      <path
        d="M52 34 L56 48 L70 52 L56 56 L52 70 L48 56 L34 52 L48 48 Z"
        stroke="#F59E0B"
        strokeWidth="0.8"
        strokeOpacity="0.5"
      />
    </svg>
  );
}

function MughalArchFrame() {
  return (
    <svg
      viewBox="0 0 420 64"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none mx-auto mb-1 h-7 w-52 opacity-45"
    >
      <path
        d="M10 56 H135 C158 56 176 42 190 22 C198 11 205 6 210 4 C215 6 222 11 230 22 C244 42 262 56 285 56 H410"
        stroke="url(#mughalGold)"
        strokeWidth="1.2"
      />
      <circle cx="210" cy="24" r="4" stroke="#FDE68A" strokeWidth="1" />
      <defs>
        <linearGradient id="mughalGold" x1="10" y1="30" x2="410" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F59E0B" stopOpacity="0" />
          <stop offset="0.35" stopColor="#F59E0B" stopOpacity="0.7" />
          <stop offset="0.5" stopColor="#FDE68A" stopOpacity="1" />
          <stop offset="0.65" stopColor="#F59E0B" stopOpacity="0.7" />
          <stop offset="1" stopColor="#F59E0B" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function resolvePortalFromPath(pathname) {
  return LOGIN_PORTALS.find((p) => p.path === pathname) || LOGIN_PORTALS[2];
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
  const [hoursInfo, setHoursInfo] = useState({
    openTime: '11:00',
    closeTime: '23:30',
    isOpenNow: true,
  });

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        if (s?.openTime && s?.closeTime) setHoursInfo(s);
      })
      .catch(() => {});
  }, []);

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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#120D0A] px-4 py-8 text-amber-50">
      {/* Ambient fine-dining photo + deep espresso radial vignette */}
      <div
        className="animate-ken-burns pointer-events-none fixed inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: "url('/images/darbar-dining-bg.jpg')" }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(18, 13, 10, 0.45) 0%, rgba(18, 13, 10, 0.85) 62%, rgba(12, 8, 6, 0.97) 100%)',
        }}
      />

      {/* Role-reactive warm ambient glow */}
      <div
        className={`animate-aurora pointer-events-none fixed -top-32 left-1/2 h-[30rem] w-[48rem] -translate-x-1/2 rounded-full bg-gradient-to-r ${activePortal.ambientGlow} blur-[140px] transition-all duration-700`}
      />

      {/* Mughal geometric filigree corners */}
      <MughalCornerMotif className="fixed left-0 top-0 h-56 w-56 opacity-[0.07]" />
      <MughalCornerMotif className="fixed bottom-0 right-0 h-56 w-56 rotate-180 opacity-[0.07]" />

      {/* Floating warm golden ember particles */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {EMBER_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="ember-particle"
            style={{
              left: p.left,
              bottom: p.bottom,
              width: `${p.size}px`,
              height: `${p.size}px`,
              '--dur': p.dur,
              '--delay': p.delay,
            }}
          />
        ))}
      </div>

      {/* Clean Centered Brand Header + Login Portal */}
      <div className="animate-fade-up relative z-10 flex w-full max-w-lg flex-col items-center">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-2.5 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#EA580C] text-[#120D0A] shadow-[0_0_28px_rgba(245,158,11,0.45)] ring-4 ring-amber-500/20">
            <UtensilsCrossed className="h-6 w-6" />
          </div>

          <MughalArchFrame />

          <h1 className="font-display bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#EA580C] bg-clip-text text-4xl font-extrabold tracking-wide text-transparent sm:text-[42px]">
            Darbar-e-Khaas
          </h1>
          <p className="font-serif-italic mt-1 text-xs italic tracking-wider text-amber-200/75">
            Royal Indian Dining &amp; Culinary Craft
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-[#1E1611]/75 px-3.5 py-1.5 text-[11px] font-semibold text-amber-100/90 shadow-lg backdrop-blur-md">
              <span className="relative flex h-2.5 w-2.5">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-80 ${
                    hoursInfo.isOpenNow ? 'bg-emerald-400' : 'bg-rose-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                    hoursInfo.isOpenNow
                      ? 'bg-gradient-to-tr from-emerald-400 to-[#FDE68A]'
                      : 'bg-rose-500'
                  }`}
                />
              </span>
              <span>{hoursInfo.isOpenNow ? 'Open Now' : 'Closed Now'}</span>
              <span className="text-amber-500/50">·</span>
              <span className="font-mono text-[#FDE68A]/90">
                {formatTime12h(hoursInfo.openTime)} – {formatTime12h(hoursInfo.closeTime)}
              </span>
            </div>
          </div>
        </div>

        {/* Frosted Espresso Login Card */}
        <div className="relative w-full overflow-hidden rounded-[28px] border border-amber-500/20 bg-[#1E1611]/80 p-7 shadow-[0_28px_60px_-15px_rgba(0,0,0,0.9),0_0_40px_-15px_rgba(245,158,11,0.22)] backdrop-blur-xl">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FDE68A]/75 to-transparent" />
          <MughalCornerMotif className="pointer-events-none absolute -right-4 -top-4 h-24 w-24 rotate-90 opacity-[0.06]" />

          {/* Symmetrical 3x2 Role Portal Grid */}
          <div className="mb-5">
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200/65">
              <span>Select Access Portal</span>
              <span className="font-mono text-[#FDE68A]/70">{activePortal.path}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LOGIN_PORTALS.map((portal) => {
                const Icon = portal.icon;
                const isSelected = activePortal.id === portal.id;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => selectPortal(portal)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all duration-300 active:scale-[0.97] ${
                      isSelected
                        ? `${portal.pillActive} -translate-y-0.5`
                        : 'border-amber-500/15 bg-[#120D0A]/65 text-amber-100/70 hover:-translate-y-0.5 hover:border-amber-400/40 hover:text-[#FDE68A] hover:shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{portal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-5 flex items-center gap-3.5 border-y border-amber-500/15 py-4">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activePortal.btnGradient} text-white shadow-lg shadow-amber-500/25`}
            >
              <PortalIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-amber-50">
                {activePortal.title}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-200/80">
                <Flame className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                {activePortal.tagline}
              </p>
            </div>
          </div>

          {activePortal.id === 'customer' && (
            <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-amber-500/15 bg-[#120D0A]/80 p-1.5">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'login'
                    ? 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white shadow'
                    : 'text-amber-100/60 hover:text-amber-100'
                }`}
              >
                Guest Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'register'
                    ? 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white shadow'
                    : 'text-amber-100/60 hover:text-amber-100'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-2xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && activePortal.id === 'customer' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-amber-100/85">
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
                  <label className="mb-1.5 block text-xs font-semibold text-amber-100/85">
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
              <label className="mb-1.5 block text-xs font-semibold text-amber-100/85">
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
              <label className="mb-1.5 block text-xs font-semibold text-amber-100/85">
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
                  className="absolute right-3 top-2.5 text-amber-200/50 hover:text-[#FDE68A]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`btn-royal-sheen mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${activePortal.btnGradient} py-3 text-sm font-bold text-white shadow-[0_10px_28px_-6px_rgba(234,88,12,0.55)] transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-50`}
            >
              {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {loading
                ? 'Entering Darbar...'
                : mode === 'login'
                ? `Sign In to ${activePortal.label}`
                : 'Create Guest Account'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 border-t border-amber-500/15 pt-4">
              <button
                type="button"
                onClick={() => setShowHints((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-medium text-amber-200/70 hover:text-[#FDE68A]"
              >
                <span>Need demo login credentials for {activePortal.label}?</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHints ? 'rotate-180' : ''}`} />
              </button>

              {showHints && (
                <div className="mt-3 flex items-center justify-between rounded-2xl border border-amber-500/20 bg-[#120D0A]/80 p-3 text-xs">
                  <div>
                    <div className="text-amber-100/70">
                      User: <code className="font-mono text-[#FDE68A]">{activePortal.demoUser}</code>
                    </div>
                    <div className="text-amber-100/70">
                      Pass: <code className="font-mono text-[#F59E0B]">password123</code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={autofillCurrentPortal}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-[#FDE68A] transition hover:bg-amber-500/25 active:scale-[0.97]"
                  >
                    Autofill
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-amber-200/55">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Protected by JWT Authentication &amp; Role-Based Access Control
        </div>
      </div>
    </div>
  );
}
