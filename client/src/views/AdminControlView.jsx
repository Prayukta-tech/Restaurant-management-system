import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Download,
  Minus,
  Package,
  Plus,
  Printer,
  Shield,
  Trash2,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { api, formatINR, formatTime12h } from '../api';

export function AdminControlView({ user, menu, inventory, settings, onRefresh, onNotify }) {
  const [tab, setTab] = useState('reports');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [salesReport, setSalesReport] = useState(null);
  const [popularItems, setPopularItems] = useState([]);
  const [customersReport, setCustomersReport] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [menuForm, setMenuForm] = useState({
    itemCode: '',
    itemName: '',
    category: 'Main Course',
    description: '',
    price: '',
    taxRate: '5',
    inventoryId: '',
    stockUsagePerOrder: '1',
  });
  const [invForm, setInvForm] = useState({
    itemName: '',
    stockQuantity: '20',
    reorderLevel: '5',
    unit: 'kg',
  });
  const [userForm, setUserForm] = useState({
    name: '',
    username: '',
    password: 'password123',
    role: 'WAITER',
  });
  const [hoursForm, setHoursForm] = useState({
    openTime: settings?.openTime || '11:00',
    closeTime: settings?.closeTime || '23:30',
    statusMode: settings?.statusMode || 'AUTO',
  });

  useEffect(() => {
    if (settings) {
      setHoursForm({
        openTime: settings.openTime,
        closeTime: settings.closeTime,
        statusMode: settings.statusMode,
      });
    }
  }, [settings]);

  const isAdmin = user.role === 'ADMIN';

  async function handleSaveHours(e) {
    e.preventDefault();
    try {
      await api.updateSettings(hoursForm);
      onNotify(
        `Operating hours saved (${formatTime12h(hoursForm.openTime)} – ${formatTime12h(hoursForm.closeTime)})`,
        'success'
      );
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function loadReportsAndAdmin() {
    try {
      const [sales, popular, custs, logs] = await Promise.all([
        api.getSalesReport(fromDate, toDate),
        api.getPopularItemsReport(fromDate, toDate),
        api.getCustomersReport(),
        api.getAuditLogs(),
      ]);
      setSalesReport(sales);
      setPopularItems(popular);
      setCustomersReport(custs);
      setAuditLogs(logs);

      const usrs = await api.getUsers();
      setStaffUsers(usrs);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    loadReportsAndAdmin();
  }, [fromDate, toDate]);

  async function handleAddMenu(e) {
    e.preventDefault();
    try {
      await api.createMenuItem({
        ...menuForm,
        price: Number(menuForm.price),
        taxRate: Number(menuForm.taxRate),
        inventoryId: menuForm.inventoryId ? Number(menuForm.inventoryId) : null,
        stockUsagePerOrder: Number(menuForm.stockUsagePerOrder || 1),
      });
      setMenuForm({
        itemCode: '',
        itemName: '',
        category: 'Main Course',
        description: '',
        price: '',
        taxRate: '5',
        inventoryId: '',
        stockUsagePerOrder: '1',
      });
      onNotify('Menu item created.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function toggleMenuAvail(item) {
    try {
      await api.updateMenuItem(item.itemId, { available: !item.available });
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function deleteMenu(itemId) {
    try {
      await api.deleteMenuItem(itemId);
      onNotify('Menu item removed/archived.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleAddInventory(e) {
    e.preventDefault();
    try {
      await api.createInventory({
        ...invForm,
        stockQuantity: Number(invForm.stockQuantity),
        reorderLevel: Number(invForm.reorderLevel),
      });
      setInvForm({ itemName: '', stockQuantity: '20', reorderLevel: '5', unit: 'kg' });
      onNotify('Inventory stock added.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function adjustStock(inventoryId, delta) {
    try {
      await api.updateInventory(inventoryId, { delta });
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    try {
      await api.createUser(userForm);
      setUserForm({ name: '', username: '', password: 'password123', role: 'WAITER' });
      onNotify('Staff account created.', 'success');
      await loadReportsAndAdmin();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function toggleUserActive(target) {
    try {
      await api.updateUser(target.userId, { active: !target.active });
      await loadReportsAndAdmin();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function changeUserRole(target, role) {
    try {
      await api.updateUser(target.userId, { role });
      onNotify(`Updated @${target.username} role to ${role}.`, 'success');
      await loadReportsAndAdmin();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  function exportSalesCsv() {
    if (!salesReport) return;
    const rows = [
      ['Order Number', 'Type', 'Date', 'Subtotal', 'Discount', 'CGST', 'SGST', 'Total'],
      ...salesReport.recentSettledOrders.map((o) => [
        o.orderNumber,
        o.orderType,
        o.orderDatetime,
        o.subtotal,
        o.discountAmount,
        o.cgstAmount,
        o.sgstAmount,
        o.totalAmount,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `darbar-e-khaas-sales-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs = [
    { id: 'reports', label: 'Financial & Sales Reports', icon: BarChart3 },
    { id: 'menu', label: 'Menu Master', icon: Utensils },
    { id: 'inventory', label: 'Inventory & Low-Stock', icon: Package },
    { id: 'staff', label: 'Staff & RBAC', icon: Shield },
    { id: 'audit', label: 'Audit Logs', icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveHours}
        className="glass-panel flex flex-wrap items-end justify-between gap-4 rounded-2xl p-4"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-[#F59E0B]">
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-bold text-white">Restaurant Opening &amp; Closing Hours</div>
            <div className="text-xs text-amber-200/70">
              Currently{' '}
              <strong className={settings?.isOpenNow ? 'text-emerald-400' : 'text-rose-400'}>
                {settings?.isOpenNow ? 'OPEN' : 'CLOSED'}
              </strong>{' '}
              ({formatTime12h(hoursForm.openTime)} – {formatTime12h(hoursForm.closeTime)})
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-amber-200/75">Open Time</label>
            <input
              type="time"
              className="input-dark rounded-xl px-3 py-1.5 font-mono text-xs"
              value={hoursForm.openTime}
              onChange={(e) => setHoursForm({ ...hoursForm, openTime: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-amber-200/75">Close Time</label>
            <input
              type="time"
              className="input-dark rounded-xl px-3 py-1.5 font-mono text-xs"
              value={hoursForm.closeTime}
              onChange={(e) => setHoursForm({ ...hoursForm, closeTime: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-amber-200/75">Mode</label>
            <select
              className="input-dark rounded-xl px-3 py-1.5 text-xs font-semibold"
              value={hoursForm.statusMode}
              onChange={(e) => setHoursForm({ ...hoursForm, statusMode: e.target.value })}
            >
              <option value="AUTO">Auto (By Hours)</option>
              <option value="OPEN">Force Open</option>
              <option value="CLOSED">Force Closed</option>
            </select>
          </div>
          <button
            type="submit"
            className="btn-royal-sheen rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-4 py-2 text-xs font-bold text-white shadow hover:brightness-110"
          >
            Save Hours
          </button>
        </div>
      </form>

      <div className="glass-panel flex flex-wrap gap-2 rounded-2xl p-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'border border-white/10 bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'reports' && salesReport && (
        <div className="space-y-6">
          <div className="glass-panel flex flex-wrap items-end justify-between gap-3 rounded-2xl p-4">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">From Date</label>
                <input
                  type="date"
                  className="input-dark rounded-xl px-3 py-1.5 text-xs"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">To Date</label>
                <input
                  type="date"
                  className="input-dark rounded-xl px-3 py-1.5 text-xs"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={exportSalesCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <Printer className="h-3.5 w-3.5" /> Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Net Settled Revenue</div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-400">
                {formatINR(salesReport.summary.netRevenue)}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                {salesReport.summary.totalOrdersServed} paid orders
              </div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Gross Sales</div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                {formatINR(salesReport.summary.grossSales)}
              </div>
              <div className="mt-1 text-xs text-emerald-400">
                Discounts: {formatINR(salesReport.summary.totalDiscounts)}
              </div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">GST Collected (5%)</div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-white">
                {formatINR(salesReport.summary.totalGst)}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                CGST {formatINR(salesReport.summary.cgstCollected)} · SGST{' '}
                {formatINR(salesReport.summary.sgstCollected)}
              </div>
            </div>
            <div className="glass-panel rounded-2xl p-5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Low-Stock Alerts</div>
              <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-400">
                {inventory.filter((i) => i.isLowStock).length}
              </div>
              <div className="mt-1 text-xs text-zinc-400">
                Out of {inventory.length} tracked ingredients
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="glass-panel rounded-2xl p-6">
              <h3 className="mb-4 text-base font-bold text-white">Payment Mode Breakdown</h3>
              <div className="space-y-4">
                {salesReport.paymentBreakdown.map((pb) => (
                  <div key={pb.mode}>
                    <div className="flex justify-between text-xs font-bold text-zinc-300">
                      <span>{pb.mode}</span>
                      <span className="font-mono text-white">
                        {formatINR(pb.amount)} ({pb.percentage}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-zinc-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                        style={{ width: `${pb.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6">
              <h3 className="mb-4 text-base font-bold text-white">Top-Selling Menu Items</h3>
              <div className="space-y-3">
                {popularItems.slice(0, 6).map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="flex items-center justify-between border-b border-white/10 pb-2.5 text-xs"
                  >
                    <span>
                      <strong className="text-amber-400">#{idx + 1}</strong>{' '}
                      <span className="font-bold text-white">{item.itemName}</span>{' '}
                      <span className="text-zinc-400">({item.category})</span>
                    </span>
                    <span className="font-mono font-bold text-zinc-200">
                      {item.quantitySold} sold · {formatINR(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6">
            <h3 className="mb-4 text-base font-bold text-white">Customer Visits &amp; Spend History</h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Phone</th>
                  <th className="py-2.5 pr-4">Visits</th>
                  <th className="py-2.5 pr-4">Settled Orders</th>
                  <th className="py-2.5">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {customersReport.map((c) => (
                  <tr key={c.customerId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-semibold text-white">{c.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-400">{c.phone}</td>
                    <td className="py-3 pr-4 text-zinc-300">{c.visitsCount}</td>
                    <td className="py-3 pr-4 text-zinc-300">{c.paidOrderCount}</td>
                    <td className="py-3 font-mono font-bold text-amber-400">{formatINR(c.totalSpend)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'menu' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddMenu}
            className="glass-panel grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              className="input-dark rounded-xl px-3 py-2 text-xs"
              placeholder="Item Code (e.g. M209)"
              value={menuForm.itemCode}
              onChange={(e) => setMenuForm({ ...menuForm, itemCode: e.target.value })}
              required
            />
            <input
              className="input-dark rounded-xl px-3 py-2 text-xs"
              placeholder="Dish Name"
              value={menuForm.itemName}
              onChange={(e) => setMenuForm({ ...menuForm, itemName: e.target.value })}
              required
            />
            <select
              className="input-dark rounded-xl px-3 py-2 text-xs"
              value={menuForm.category}
              onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
            >
              <option>Starters</option>
              <option>Main Course</option>
              <option>Breads</option>
              <option>Beverages</option>
              <option>Desserts</option>
            </select>
            <input
              type="number"
              min="0"
              step="1"
              className="input-dark rounded-xl px-3 py-2 text-xs"
              placeholder="Price (₹)"
              value={menuForm.price}
              onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
              required
            />
            <input
              className="input-dark rounded-xl px-3 py-2 text-xs sm:col-span-2"
              placeholder="Description"
              value={menuForm.description}
              onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
            />
            <select
              className="input-dark rounded-xl px-3 py-2 text-xs"
              value={menuForm.inventoryId}
              onChange={(e) => setMenuForm({ ...menuForm, inventoryId: e.target.value })}
            >
              <option value="">Link Ingredient (optional)</option>
              {inventory.map((inv) => (
                <option key={inv.inventoryId} value={inv.inventoryId}>
                  {inv.itemName} ({inv.unit})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              <Plus className="h-4 w-4" /> Add Menu Item
            </button>
          </form>

          <div className="glass-panel overflow-x-auto rounded-2xl p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Dish</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Price</th>
                  <th className="py-2.5 pr-4">Stock Link</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {menu.map((item) => (
                  <tr key={item.itemId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-mono text-xs font-bold text-amber-400">{item.itemCode}</td>
                    <td className="py-3 pr-4 font-semibold text-white">{item.itemName}</td>
                    <td className="py-3 pr-4 text-xs text-zinc-400">{item.category}</td>
                    <td className="py-3 pr-4 font-mono font-bold text-white">{formatINR(item.price)}</td>
                    <td className="py-3 pr-4 text-xs text-zinc-400">
                      {item.inventoryName ? `${item.inventoryName} (-${item.stockUsagePerOrder})` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <button
                        onClick={() => toggleMenuAvail(item)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                          item.available
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {item.available ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td className="py-3">
                      <button
                        onClick={() => deleteMenu(item.itemId)}
                        className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddInventory}
            className="glass-panel grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-5"
          >
            <input
              className="input-dark rounded-xl px-3 py-2 text-xs sm:col-span-2"
              placeholder="Ingredient Name"
              value={invForm.itemName}
              onChange={(e) => setInvForm({ ...invForm, itemName: e.target.value })}
              required
            />
            <input
              type="number"
              step="0.5"
              className="input-dark rounded-xl px-3 py-2 text-xs"
              placeholder="Qty"
              value={invForm.stockQuantity}
              onChange={(e) => setInvForm({ ...invForm, stockQuantity: e.target.value })}
              required
            />
            <input
              type="number"
              step="0.5"
              className="input-dark rounded-xl px-3 py-2 text-xs"
              placeholder="Reorder level"
              value={invForm.reorderLevel}
              onChange={(e) => setInvForm({ ...invForm, reorderLevel: e.target.value })}
              required
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              <Plus className="h-4 w-4" /> Add Stock
            </button>
          </form>

          <div className="glass-panel overflow-x-auto rounded-2xl p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 pr-4">Ingredient</th>
                  <th className="py-2.5 pr-4">In Stock</th>
                  <th className="py-2.5 pr-4">Reorder Level</th>
                  <th className="py-2.5 pr-4">Alert</th>
                  <th className="py-2.5">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {inventory.map((inv) => (
                  <tr key={inv.inventoryId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-semibold text-white">{inv.itemName}</td>
                    <td className="py-3 pr-4 font-mono font-bold text-white">
                      {inv.stockQuantity} {inv.unit}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-400">
                      {inv.reorderLevel} {inv.unit}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          inv.isLowStock
                            ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                            : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {inv.isLowStock ? 'LOW STOCK ALERT' : 'HEALTHY'}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => adjustStock(inv.inventoryId, -1)}
                          className="rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
                        >
                          <Minus className="inline h-3 w-3" /> 1
                        </button>
                        <button
                          onClick={() => adjustStock(inv.inventoryId, 10)}
                          className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-amber-500"
                        >
                          +10 {inv.unit}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-6">
          {isAdmin && (
            <form
              onSubmit={handleCreateUser}
              className="glass-panel grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-5"
            >
              <input
                className="input-dark rounded-xl px-3 py-2 text-xs"
                placeholder="Full Name"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                required
              />
              <input
                className="input-dark rounded-xl px-3 py-2 text-xs"
                placeholder="Username"
                value={userForm.username}
                onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                required
              />
              <input
                type="password"
                className="input-dark rounded-xl px-3 py-2 text-xs"
                placeholder="Password"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                required
              />
              <select
                className="input-dark rounded-xl px-3 py-2 text-xs"
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
              >
                <option value="WAITER">WAITER</option>
                <option value="KITCHEN">KITCHEN</option>
                <option value="CASHIER">CASHIER</option>
                <option value="MANAGER">MANAGER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
              >
                <UserPlus className="h-4 w-4" /> Create Staff
              </button>
            </form>
          )}

          <div className="glass-panel overflow-x-auto rounded-2xl p-5">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Username</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {isAdmin && <th className="py-2.5">Toggle</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {staffUsers.map((u) => (
                  <tr key={u.userId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-semibold text-white">{u.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-zinc-400">@{u.username}</td>
                    <td className="py-3 pr-4">
                      {isAdmin ? (
                        <select
                          aria-label={`Role for ${u.username}`}
                          className="input-dark rounded-lg px-2.5 py-1 text-xs font-bold"
                          value={u.role}
                          onChange={(e) => changeUserRole(u, e.target.value)}
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="WAITER">WAITER</option>
                          <option value="KITCHEN">KITCHEN</option>
                          <option value="CASHIER">CASHIER</option>
                          <option value="CUSTOMER">CUSTOMER</option>
                        </select>
                      ) : (
                        <span className="rounded-full border border-white/10 bg-zinc-900 px-2.5 py-0.5 text-xs font-bold text-zinc-200">
                          {u.role}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          u.active
                            ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                            : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {u.active ? 'ACTIVE' : 'DISABLED'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3">
                        <button
                          onClick={() => toggleUserActive(u)}
                          className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                        >
                          {u.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="glass-panel overflow-x-auto rounded-2xl p-6">
          <h3 className="mb-4 text-base font-bold text-white">Security &amp; Operations Audit Trail</h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 uppercase tracking-wider text-zinc-400">
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 pr-4">Actor</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Entity</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {auditLogs.map((log) => (
                <tr key={log.logId} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 font-mono text-zinc-400">
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-zinc-200">
                    {log.username ? `${log.username} (${log.userRole})` : 'System'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-bold text-amber-400">{log.action}</td>
                  <td className="py-2.5 pr-4 text-zinc-400">{log.entity}</td>
                  <td className="py-2.5 text-zinc-300">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
