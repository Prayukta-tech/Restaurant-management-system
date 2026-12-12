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
import { api, clearAuth, getStoredAuth, saveAuth } from './api';
import { LoginScreen } from './components/LoginScreen';
import { AdminControlView } from './views/AdminControlView';
import { CashierBillingView } from './views/CashierBillingView';
import { CustomerPortalView } from './views/CustomerPortalView';
import { FloorPlanView } from './views/FloorPlanView';
import { KitchenKdsView } from './views/KitchenKdsView';
import { WaiterPosView } from './views/WaiterPosView';

const ALL_TABS = [
  { id: 'floor', label: 'Floor & Reservations', icon: LayoutGrid, roles: ['ADMIN', 'MANAGER', 'WAITER', 'CASHIER'] },
  { id: 'pos', label: 'Waiter POS', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'WAITER'] },
  { id: 'kds', label: 'Kitchen (KDS)', icon: ChefHat, roles: ['ADMIN', 'MANAGER', 'WAITER', 'KITCHEN'] },
  { id: 'cashier', label: 'Cashier Billing', icon: CreditCard, roles: ['ADMIN', 'MANAGER', 'CASHIER'] },
  { id: 'admin', label: 'Control Center', icon: ShieldCheck, roles: ['ADMIN', 'MANAGER'] },
  { id: 'customer', label: 'Guest Self-Service', icon: Sparkles, roles: ['CUSTOMER'] },
];

export default function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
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
  const [toast, setToast] = useState(null);

  const user = auth.user;

  const allowedTabs = useMemo(() => {
    if (!user) return [];
    return ALL_TABS.filter((t) => t.roles.includes(user.role));
  }, [user]);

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
    socket.on('PAYMENT_SETTLED', () => refreshData());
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
    const defaultTab = ALL_TABS.find((t) => t.roles.includes(loggedInUser.role));
    if (defaultTab) setActiveTab(defaultTab.id);
  }

  function handleLogout() {
    clearAuth();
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
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="no-print sticky top-0 z-30 border-b border-stone-800 bg-stone-950 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600">
              <UtensilsCrossed className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">
                The Grand Gourmet
              </div>
              <div className="flex items-center gap-2 text-[11px] text-stone-400">
                <span>{user.name}</span>
                <span className="rounded bg-amber-600/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400">
                  {user.role}
                </span>
              </div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {allowedTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    isActive
                      ? 'bg-amber-600 text-white shadow'
                      : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'kds' && kdsTickets.length > 0 && (
                    <span className="rounded-full bg-white/20 px-1.5 py-0.2 font-mono text-[10px]">
                      {kdsTickets.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                socketConnected
                  ? 'bg-emerald-950 text-emerald-300'
                  : 'bg-rose-950 text-rose-300'
              }`}
            >
              {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {socketConnected ? 'LIVE WS' : 'OFFLINE'}
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-700 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:bg-stone-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Switch Role
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {toast && (
          <div
            className={`no-print mb-5 flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold shadow-sm ${
              toast.type === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-emerald-300 bg-emerald-50 text-emerald-800'
            }`}
          >
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="rounded p-0.5 hover:bg-black/5">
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
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}

        {activeTab === 'customer' && (
          <CustomerPortalView
            user={user}
            menu={menu}
            tables={tables}
            orders={orders}
            onRefresh={refreshData}
            onNotify={notify}
          />
        )}
      </main>
    </div>
  );
}
