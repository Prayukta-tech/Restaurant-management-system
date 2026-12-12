import { useMemo, useState } from 'react';
import { Minus, Plus, Search, Send, ShoppingBasket, Trash2, XCircle } from 'lucide-react';
import { api, formatINR } from '../api';

export function WaiterPosView({ menu, tables, orders, initialTableId, onRefresh, onNotify }) {
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [orderType, setOrderType] = useState('DINE_IN');
  const [tableId, setTableId] = useState(() => {
    if (initialTableId) return String(initialTableId);
    const free = tables.find((t) => t.status === 'AVAILABLE');
    return free ? String(free.tableId) : '';
  });
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [cart, setCart] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const categories = ['ALL', ...new Set(menu.map((m) => m.category))];

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (category !== 'ALL' && item.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.itemName.toLowerCase().includes(q) ||
          item.itemCode.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menu, category, search]);

  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const cgst = subtotal * 0.025;
  const sgst = subtotal * 0.025;
  const grandTotal = subtotal + cgst + sgst;

  function addItem(item) {
    if (!item.available) return;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.itemId === item.itemId);
      if (idx >= 0) {
        return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        { itemId: item.itemId, itemCode: item.itemCode, itemName: item.itemName, price: item.price, quantity: 1, notes: '' },
      ];
    });
  }

  function updateQty(itemId, delta) {
    setCart((prev) =>
      prev
        .map((c) => (c.itemId === itemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  function updateNote(itemId, notes) {
    setCart((prev) => prev.map((c) => (c.itemId === itemId ? { ...c, notes } : c)));
  }

  async function submitOrder(e) {
    e.preventDefault();
    if (cart.length === 0) {
      onNotify('Select at least one dish before sending KOT.', 'error');
      return;
    }
    if (orderType === 'DINE_IN' && !tableId) {
      onNotify('Please choose a dining table for dine-in orders.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const selectedTable = tables.find((t) => String(t.tableId) === String(tableId));
      const existingOrderForTable = selectedTable?.activeOrder;

      if (orderType === 'DINE_IN' && existingOrderForTable) {
        await api.updateOrder(existingOrderForTable.orderId, {
          addItems: cart.map((c) => ({ itemId: c.itemId, quantity: c.quantity, notes: c.notes })),
        });
        onNotify(`Added items to existing ${existingOrderForTable.orderNumber} (${selectedTable.tableNumber})`, 'success');
      } else {
        const created = await api.createOrder({
          orderType,
          tableId: orderType === 'DINE_IN' ? Number(tableId) : null,
          customerName: customerName.trim() || 'Walk-in Guest',
          customerPhone: customerPhone.trim() || null,
          items: cart.map((c) => ({ itemId: c.itemId, quantity: c.quantity, notes: c.notes })),
        });
        onNotify(`KOT sent to Kitchen! Order ${created.orderNumber}`, 'success');
      }

      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelItemBeforeReady(orderId, orderItemId) {
    try {
      await api.updateOrderItemStatus(orderId, orderItemId, 'CANCELLED');
      onNotify('Item cancelled from kitchen ticket.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function markServed(orderId) {
    try {
      await api.updateOrderStatus(orderId, 'SERVED');
      onNotify('Order marked SERVED.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  const activeOrders = orders.filter((o) => !['PAID', 'CANCELLED'].includes(o.status));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    category === cat
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative min-w-56 flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                className="w-full rounded-xl border border-stone-300 py-2 pl-9 pr-3 text-xs font-medium focus:border-amber-500 focus:outline-none"
                placeholder="Search code or dish..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredMenu.map((item) => (
              <button
                key={item.itemId}
                type="button"
                disabled={!item.available}
                onClick={() => addItem(item)}
                className={`flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${
                  item.available
                    ? 'border-stone-200 bg-white hover:border-amber-500 hover:shadow-md'
                    : 'cursor-not-allowed border-stone-200 bg-stone-100 opacity-55'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-stone-400">{item.itemCode}</span>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                      {item.category}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-stone-900">{item.itemName}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-stone-500">{item.description}</p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
                  <span className="font-mono text-sm font-extrabold text-amber-700">
                    {formatINR(item.price)}
                  </span>
                  <span className={`text-[11px] font-bold ${item.available ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {item.available ? '+ Add to KOT' : '86 / Sold Out'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={submitOrder}
          className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-md lg:sticky lg:top-6 lg:col-span-5 xl:col-span-4"
        >
          <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <ShoppingBasket className="h-5 w-5 text-amber-600" /> Active Order Basket
            </h3>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-stone-500">
                Order Type
              </label>
              <select
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
              >
                <option value="DINE_IN">DINE_IN</option>
                <option value="TAKEAWAY">TAKEAWAY</option>
              </select>
            </div>
            {orderType === 'DINE_IN' && (
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-stone-500">
                  Table
                </label>
                <select
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                >
                  <option value="">Select Table</option>
                  {tables.map((t) => (
                    <option key={t.tableId} value={t.tableId} disabled={t.status === 'CLEANING'}>
                      {t.tableNumber} ({t.status})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2.5">
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Guest Name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
            <input
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              placeholder="Phone (loyalty)"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </div>

          <div className="max-h-72 space-y-3 overflow-y-auto border-y border-stone-200 py-3">
            {cart.length === 0 ? (
              <p className="py-8 text-center text-xs text-stone-400">
                Tap dishes from the menu to assemble a Kitchen Order Ticket (KOT).
              </p>
            ) : (
              cart.map((line) => (
                <div key={line.itemId} className="rounded-xl bg-stone-50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-stone-900">{line.itemName}</div>
                      <div className="font-mono text-[11px] text-stone-500">
                        {formatINR(line.price)} x {line.quantity} = {formatINR(line.price * line.quantity)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(line.itemId, -1)}
                        className="rounded-lg border border-stone-300 bg-white p-1 hover:bg-stone-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-mono text-xs font-bold">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(line.itemId, 1)}
                        className="rounded-lg border border-stone-300 bg-white p-1 hover:bg-stone-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(line.itemId, -line.quantity)}
                        className="rounded-lg bg-rose-100 p-1 text-rose-700 hover:bg-rose-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    className="mt-2 w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px]"
                    placeholder="Kitchen note (e.g., Less spicy, No onion)..."
                    value={line.notes}
                    onChange={(e) => updateNote(line.itemId, e.target.value)}
                  />
                </div>
              ))
            )}
          </div>

          <div className="my-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span className="font-mono">{formatINR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>CGST (2.5%)</span>
              <span className="font-mono">{formatINR(cgst)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>SGST (2.5%)</span>
              <span className="font-mono">{formatINR(sgst)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-extrabold text-stone-900">
              <span>Estimated Total</span>
              <span className="font-mono">{formatINR(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-lg transition hover:bg-amber-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Sending KOT...' : 'Confirm & Send KOT to Kitchen'}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-stone-900">
          Open Floor Orders ({activeOrders.length})
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {activeOrders.map((order) => (
            <div key={order.orderId} className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-extrabold">{order.orderNumber}</span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  {order.status}
                </span>
              </div>
              <div className="mt-1 text-xs text-stone-600">
                {order.tableNumber ? `Table ${order.tableNumber}` : 'Takeaway'} ·{' '}
                {order.customerName || 'Walk-in'}
              </div>

              <div className="mt-3 space-y-1.5 border-t border-stone-200 pt-2.5 text-xs">
                {order.items.map((item) => (
                  <div key={item.orderItemId} className="flex items-center justify-between gap-2">
                    <span className={item.itemStatus === 'CANCELLED' ? 'line-through opacity-50' : ''}>
                      <strong>{item.quantity}x</strong> {item.itemName}{' '}
                      <span className="text-[10px] font-semibold text-stone-500">[{item.itemStatus}]</span>
                    </span>
                    {['QUEUED', 'COOKING'].includes(item.itemStatus) && (
                      <button
                        onClick={() => cancelItemBeforeReady(order.orderId, item.orderItemId)}
                        title="Cancel before ready"
                        className="text-rose-600 hover:text-rose-800"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-2.5">
                <span className="font-mono text-sm font-bold">{formatINR(order.totalAmount)}</span>
                {order.status === 'READY' && (
                  <button
                    onClick={() => markServed(order.orderId)}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Mark Served
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
