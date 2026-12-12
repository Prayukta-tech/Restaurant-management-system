import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChefHat,
  CreditCard,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { io as createSocket } from 'socket.io-client';
import { api, clearAuth, formatTime12h, getStoredAuth, saveAuth } from './api';
import { LoginScreen } from './components/LoginScreen';
import { AdminControlView } from './views/AdminControlView';
import { CashierBillingView } from './views/CashierBillingView';
import { CustomerPortalView } from './views/CustomerPortalView';
import { FloorPlanView } from './views/FloorPlanView';
import { KitchenKdsView } from './views/KitchenKdsView';
import { WaiterPosView } from './views/WaiterPosView';

const ALL_TABS = [
  { id: 'floor', label: 'Floor & Bookings', icon: LayoutGrid, roles: ['ADMIN', 'MANAGER', 'WAITER', 'CASHIER'] },
  { id: 'pos', label: 'Waiter POS', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'WAITER'] },
  { id: 'kds', label: 'Kitchen KDS', icon: ChefHat, roles: ['ADMIN', 'MANAGER', 'WAITER', 'KITCHEN'] },
  { id: 'cashier', label: 'Cashier & Bills', icon: CreditCard, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
  { id: 'admin', label: 'Control Center', icon: ShieldCheck, roles: ['ADMIN', 'MANAGER'] },
  { id: 'customer', label: 'Dining & Order', icon: Sparkles, roles: ['CUSTOMER'] },
];

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="hidden rounded-xl border border-amber-500/20 bg-[#120D0A]/80 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#FDE68A]/90 sm:inline-block">
      {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
    </span>
  );
}

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [viewAsRole, setViewAsRole] = useState('');
  const [activeTab, setActiveTab] = useState('floor');
  const [posTableId, setPosTableId] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);

  const [tables, setTables] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [kdsTickets, setKdsTickets] = useState([]);
  const [payments, setPayments] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [settings, setSettings] = useState({ openTime: '11:00', closeTime: '23:30', statusMode: 'AUTO', isOpenNow: true });
  const [toast, setToast] = useState(null);

  const user = auth.user;
  const effectiveRole = user?.role === 'ADMIN' && viewAsRole ? viewAsRole : user?.role;

  const allowedTabs = useMemo(() => {
    if (!user) return [];
    return ALL_TABS.filter((t) => t.roles.includes(effectiveRole));
  }, [user, effectiveRole]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.some((t) => t.id === activeTab)) {
      setActiveTab(allowedTabs[0].id);
    }
  }, [allowedTabs, activeTab]);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshData = useCallback(async () => {
    if (!auth.token || !auth.user) return;
    const role = auth.user.role;

    try {
      const tasks = [
        api.getTables().then(setTables),
        api.getMenu().then(setMenu),
        api.getOrders().then(setOrders),
        api.getSettings().then(setSettings),
      ];

      if (['ADMIN', 'MANAGER', 'WAITER', 'CASHIER', 'CUSTOMER'].includes(role)) {
        tasks.push(api.getReservations().then(setReservations));
      }
      if (['ADMIN', 'MANAGER', 'KITCHEN', 'WAITER'].includes(role)) {
        tasks.push(api.getKdsTickets().then(setKdsTickets));
      }
      if (['ADMIN', 'MANAGER', 'CASHIER'].includes(role)) {
        tasks.push(api.getPayments().then(setPayments));
      }
      if (['ADMIN', 'MANAGER', 'KITCHEN'].includes(role)) {
        tasks.push(api.getInventory().then(setInventory));
      }

      await Promise.all(tasks);
    } catch (err) {
      if (err.status === 401) {
        clearAuth();
        setAuth({ token: null, user: null });
      } else {
        notify(err.message, 'error');
      }
    }
  }, [auth.token, auth.user, notify]);

  useEffect(() => {
    if (!auth.token) return;
    refreshData();
  }, [auth.token, refreshData]);

  useEffect(() => {
    if (!auth.token) return;
    const socket = createSocket({ transports: ['websocket', 'polling'] });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('KOT_NEW', (order) => {
      notify(`New KOT ${order.orderNumber} received!`, 'success');
      refreshData();
    });
    socket.on('ORDER_READY', (order) => {
      notify(`Order ${order.orderNumber} is READY for pickup/service!`, 'success');
      refreshData();
    });
    socket.on('ORDER_UPDATED', () => refreshData());
    socket.on('TABLE_UPDATED', () => refreshData());
    socket.on('RESERVATION_UPDATED', () => refreshData());
    socket.on('PAYMENT_SETTLED', () => refreshData());
    socket.on('SETTINGS_UPDATED', (nextSettings) => {
      setSettings(nextSettings);
      notify(
        `Hours updated: ${formatTime12h(nextSettings.openTime)} – ${formatTime12h(nextSettings.closeTime)}`,
        'success'
      );
    });
    socket.on('LOW_STOCK_ALERT', (alerts) => {
      if (Array.isArray(alerts) && alerts.length > 0) {
        notify(`Low-Stock Alert: ${alerts.map((a) => a.itemName).join(', ')}`, 'error');
      }
      refreshData();
    });

    return () => {
      socket.disconnect();
    };
  }, [auth.token, refreshData, notify]);

  function handleAuthSuccess(token, loggedInUser) {
    saveAuth(token, loggedInUser);
    setAuth({ token, user: loggedInUser });
    setViewAsRole('');
    const defaultTab = ALL_TABS.find((t) => t.roles.includes(loggedInUser.role));
    if (defaultTab) setActiveTab(defaultTab.id);
    if (window.location.pathname.endsWith('-login')) {
      window.history.replaceState({}, '', '/');
    }
  }

  function handleLogout() {
    clearAuth();
    setViewAsRole('');
    setAuth({ token: null, user: null });
  }

  function openPosForTable(tableId) {
    setPosTableId(String(tableId));
    if (allowedTabs.some((t) => t.id === 'pos')) {
      setActiveTab('pos');
    }
  }

  if (!auth.token || !user) {
    return <LoginScreen onAuthSuccess={handleAuthSuccess} />;
  }

  const lowStockItems = inventory.filter((i) => i.isLowStock);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#120D0A] text-amber-50">
      <div
        className="pointer-events-none fixed inset-0 bg-cover bg-center opacity-18"
        style={{ backgroundImage: "url('/images/darbar-dining-bg.jpg')" }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(18, 13, 10, 0.72) 0%, rgba(18, 13, 10, 0.92) 65%, rgba(12, 8, 6, 0.98) 100%)',
        }}
      />
      <div className="animate-aurora pointer-events-none fixed inset-x-0 -top-24 h-80 bg-gradient-to-b from-amber-500/18 via-orange-500/[0.05] to-transparent blur-2xl" />

      <header className="no-print sticky top-0 z-30 border-b border-amber-500/20 bg-[#16100C]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FDE68A] via-[#F59E0B] to-[#EA580C] text-[#120D0A] shadow-lg shadow-amber-500/25">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#EA580C] bg-clip-text text-base font-extrabold tracking-wide text-transparent">
                Darbar-e-Khaas
              </div>
              <div className="flex items-center gap-2 text-[11px] text-amber-200/70">
                {user.role !== 'ADMIN' && <span>{user.name}</span>}
                <span className="rounded-md border border-amber-500/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FDE68A]">
                  {user.role}
                </span>
              </div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-2xl border border-amber-500/20 bg-[#120D0A]/80 p-1">
            {allowedTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white shadow-md shadow-amber-500/25'
                      : 'text-amber-100/65 hover:bg-amber-500/10 hover:text-[#FDE68A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'kds' && kdsTickets.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
                        isActive ? 'bg-black/25 text-white' : 'bg-amber-500/20 text-[#FDE68A]'
                      }`}
                    >
                      {kdsTickets.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[11px] font-semibold md:inline-flex ${
                settings.isOpenNow
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
              title="Restaurant Operating Hours"
            >
              <span>{settings.isOpenNow ? 'OPEN' : 'CLOSED'}</span>
              <span className="text-amber-500/50">·</span>
              <span className="text-[#FDE68A]">
                {formatTime12h(settings.openTime)}–{formatTime12h(settings.closeTime)}
              </span>
            </span>
            <LiveClock />
            {user.role === 'ADMIN' && (
              <select
                aria-label="Preview workspace role"
                value={effectiveRole}
                onChange={(e) => setViewAsRole(e.target.value)}
                className="input-dark rounded-xl px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="ADMIN">View: Admin</option>
                <option value="MANAGER">View: Manager</option>
                <option value="WAITER">View: Waiter</option>
                <option value="KITCHEN">View: Kitchen</option>
                <option value="CASHIER">View: Cashier</option>
                <option value="CUSTOMER">View: Guest Portal</option>
              </select>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                socketConnected
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
              }`}
            >
              {socketConnected ? (
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              {socketConnected ? 'LIVE SYNC' : 'OFFLINE'}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/20 bg-[#1E1611]/90 px-3.5 py-2 text-xs font-semibold text-amber-100 transition hover:border-amber-400/40 hover:bg-[#2A1F18]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-[1400px] px-5 py-7">
        {toast && (
          <div
            className={`no-print mb-6 flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl backdrop-blur-md ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/70 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
            }`}
          >
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="rounded-lg p-1 hover:bg-white/10">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {activeTab === 'floor' && (
          <FloorPlanView
            user={user}
            tables={tables}
            reservations={reservations}
            onOpenPosForTable={openPosForTable}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'pos' && (
          <WaiterPosView
            menu={menu}
            tables={tables}
            orders={orders}
            initialTableId={posTableId}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'kds' && (
          <KitchenKdsView
            tickets={kdsTickets}
            lowStockItems={lowStockItems}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'cashier' && (
          <CashierBillingView
            orders={orders}
            payments={payments}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'admin' && (
          <AdminControlView
            user={user}
            menu={menu}
            inventory={inventory}
            settings={settings}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'customer' && (
          <CustomerPortalView
            user={user}
            menu={menu}
            tables={tables}
            reservations={reservations}
            orders={orders}
            settings={settings}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}
      </main>
    </div>
  );
}
