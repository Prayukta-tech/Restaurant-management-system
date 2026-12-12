import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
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
import { api, formatINR } from '../api';

export function AdminControlView({ user, menu, inventory, onRefresh, onNotify }) {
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

  const isAdmin = user.role === 'ADMIN';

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
    a.download = `grand-gourmet-sales-report.csv`;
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
      <div className="flex flex-wrap gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'reports' && salesReport && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-500">From Date</label>
                <input
                  type="date"
                  className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-500">To Date</label>
                <input
                  type="date"
                  className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={exportSalesCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-bold hover:bg-stone-50"
              >
                <Printer className="h-3.5 w-3.5" /> Print Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-stone-500">Net Settled Revenue</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-stone-900">
                {formatINR(salesReport.summary.netRevenue)}
              </div>
              <div className="mt-1 text-xs text-stone-500">
                {salesReport.summary.totalOrdersServed} paid orders
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-stone-500">Gross Sales</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-stone-900">
                {formatINR(salesReport.summary.grossSales)}
              </div>
              <div className="mt-1 text-xs text-emerald-700">
                Discounts: {formatINR(salesReport.summary.totalDiscounts)}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-stone-500">GST Collected (5%)</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-stone-900">
                {formatINR(salesReport.summary.totalGst)}
              </div>
              <div className="mt-1 text-xs text-stone-500">
                CGST {formatINR(salesReport.summary.cgstCollected)} · SGST{' '}
                {formatINR(salesReport.summary.sgstCollected)}
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-bold uppercase text-stone-500">Low-Stock Alerts</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-rose-600">
                {inventory.filter((i) => i.isLowStock).length}
              </div>
              <div className="mt-1 text-xs text-stone-500">
                Out of {inventory.length} tracked ingredients
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-base font-bold">Payment Mode Breakdown</h3>
              <div className="space-y-4">
                {salesReport.paymentBreakdown.map((pb) => (
                  <div key={pb.mode}>
                    <div className="flex justify-between text-xs font-bold">
                      <span>{pb.mode}</span>
                      <span className="font-mono">
                        {formatINR(pb.amount)} ({pb.percentage}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-amber-600"
                        style={{ width: `${pb.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-base font-bold">Top-Selling Menu Items</h3>
              <div className="space-y-2.5">
                {popularItems.slice(0, 6).map((item, idx) => (
                  <div
                    key={item.itemId}
                    className="flex items-center justify-between border-b border-stone-100 pb-2 text-xs"
                  >
                    <span>
                      <strong className="text-stone-400">#{idx + 1}</strong>{' '}
                      <span className="font-bold text-stone-900">{item.itemName}</span>{' '}
                      <span className="text-stone-500">({item.category})</span>
                    </span>
                    <span className="font-mono font-bold">
                      {item.quantitySold} sold · {formatINR(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-base font-bold">Customer Visits &amp; Spend History</h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Phone</th>
                  <th className="py-2 pr-4">Visits</th>
                  <th className="py-2 pr-4">Settled Orders</th>
                  <th className="py-2">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {customersReport.map((c) => (
                  <tr key={c.customerId}>
                    <td className="py-2.5 pr-4 font-semibold">{c.name}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{c.phone}</td>
                    <td className="py-2.5 pr-4">{c.visitsCount}</td>
                    <td className="py-2.5 pr-4">{c.paidOrderCount}</td>
                    <td className="py-2.5 font-mono font-bold">{formatINR(c.totalSpend)}</td>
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
            className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Item Code (e.g. M209)"
              value={menuForm.itemCode}
              onChange={(e) => setMenuForm({ ...menuForm, itemCode: e.target.value })}
              required
            />
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Dish Name"
              value={menuForm.itemName}
              onChange={(e) => setMenuForm({ ...menuForm, itemName: e.target.value })}
              required
            />
            <select
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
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
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Price (₹)"
              value={menuForm.price}
              onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
              required
            />
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs sm:col-span-2"
              placeholder="Description"
              value={menuForm.description}
              onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
            />
            <select
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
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
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" /> Add Menu Item
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="py-2.5 pr-4">Code</th>
                  <th className="py-2.5 pr-4">Dish</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Price</th>
                  <th className="py-2.5 pr-4">Stock Link</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {menu.map((item) => (
                  <tr key={item.itemId}>
                    <td className="py-2.5 pr-4 font-mono text-xs font-bold">{item.itemCode}</td>
                    <td className="py-2.5 pr-4 font-semibold">{item.itemName}</td>
                    <td className="py-2.5 pr-4 text-xs">{item.category}</td>
                    <td className="py-2.5 pr-4 font-mono font-bold">{formatINR(item.price)}</td>
                    <td className="py-2.5 pr-4 text-xs text-stone-500">
                      {item.inventoryName ? `${item.inventoryName} (-${item.stockUsagePerOrder})` : '—'}
                    </td>
                    <td className="py-2.5 pr-4">
                      <button
                        onClick={() => toggleMenuAvail(item)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          item.available
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {item.available ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td className="py-2.5">
                      <button
                        onClick={() => deleteMenu(item.itemId)}
                        className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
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
            className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-5"
          >
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs sm:col-span-2"
              placeholder="Ingredient Name"
              value={invForm.itemName}
              onChange={(e) => setInvForm({ ...invForm, itemName: e.target.value })}
              required
            />
            <input
              type="number"
              step="0.5"
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Qty"
              value={invForm.stockQuantity}
              onChange={(e) => setInvForm({ ...invForm, stockQuantity: e.target.value })}
              required
            />
            <input
              type="number"
              step="0.5"
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Reorder level"
              value={invForm.reorderLevel}
              onChange={(e) => setInvForm({ ...invForm, reorderLevel: e.target.value })}
              required
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" /> Add Stock
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="py-2.5 pr-4">Ingredient</th>
                  <th className="py-2.5 pr-4">In Stock</th>
                  <th className="py-2.5 pr-4">Reorder Level</th>
                  <th className="py-2.5 pr-4">Alert</th>
                  <th className="py-2.5">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {inventory.map((inv) => (
                  <tr key={inv.inventoryId}>
                    <td className="py-2.5 pr-4 font-semibold">{inv.itemName}</td>
                    <td className="py-2.5 pr-4 font-mono font-bold">
                      {inv.stockQuantity} {inv.unit}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-stone-500">
                      {inv.reorderLevel} {inv.unit}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          inv.isLowStock
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {inv.isLowStock ? 'LOW STOCK ALERT' : 'HEALTHY'}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <div className="flex gap-2">
                        <button
                          onClick={() => adjustStock(inv.inventoryId, -1)}
                          className="rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold hover:bg-stone-100"
                        >
                          <Minus className="inline h-3 w-3" /> 1
                        </button>
                        <button
                          onClick={() => adjustStock(inv.inventoryId, 10)}
                          className="rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-stone-800"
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
              className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:grid-cols-5"
            >
              <input
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                placeholder="Full Name"
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                required
              />
              <input
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                placeholder="Username"
                value={userForm.username}
                onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                required
              />
              <input
                type="password"
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                placeholder="Password"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                required
              />
              <select
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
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
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
              >
                <UserPlus className="h-4 w-4" /> Create Staff
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Username</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {isAdmin && <th className="py-2.5">Toggle</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {staffUsers.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-2.5 pr-4 font-semibold">{u.name}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">@{u.username}</td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.active ? 'ACTIVE' : 'DISABLED'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-2.5">
                        <button
                          onClick={() => toggleUserActive(u)}
                          className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold hover:bg-stone-100"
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
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-bold">Security &amp; Operations Audit Trail</h3>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 uppercase text-stone-500">
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {auditLogs.map((log) => (
                <tr key={log.logId}>
                  <td className="py-2 pr-4 font-mono text-stone-500">
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2 pr-4 font-semibold">
                    {log.username ? `${log.username} (${log.userRole})` : 'System'}
                  </td>
                  <td className="py-2 pr-4 font-mono font-bold text-amber-700">{log.action}</td>
                  <td className="py-2 pr-4">{log.entity}</td>
                  <td className="py-2 text-stone-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
