import { useEffect, useMemo, useState } from 'react';
import { Calendar, MessageSquareHeart, Receipt, Search, ShoppingBag, Star } from 'lucide-react';
import { api, formatINR } from '../api';
import { ThermalInvoiceModal } from '../components/ThermalInvoiceModal';

export function CustomerPortalView({ user, menu, tables, orders, onRefresh, onNotify }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('TAKEAWAY');
  const [tableId, setTableId] = useState('');
  const [resForm, setResForm] = useState({
    customerPhone: '+91-9876543210',
    partySize: '2',
    tableId: '',
    reservationTime: new Date(Date.now() + 7200000).toISOString().slice(0, 16),
    notes: '',
  });
  const [feedbackList, setFeedbackList] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [invoiceBill, setInvoiceBill] = useState(null);

  useEffect(() => {
    api.getFeedback().then(setFeedbackList).catch(() => {});
  }, []);

  const categories = ['ALL', ...new Set(menu.map((m) => m.category))];
  const availableTables = tables.filter((t) => t.status === 'AVAILABLE');

  const filteredMenu = useMemo(() => {
    return menu.filter((m) => {
      if (category !== 'ALL' && m.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return m.itemName.toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [menu, category, search]);

  const subtotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const totalWithGst = subtotal * 1.05;

  function addToCart(item) {
    if (!item.available) return;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.itemId === item.itemId);
      if (idx >= 0) return prev.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c));
      return [...prev, { itemId: item.itemId, itemName: item.itemName, price: item.price, quantity: 1 }];
    });
  }

  async function placeSelfOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return;
    try {
      const created = await api.createOrder({
        orderType,
        tableId: orderType === 'DINE_IN' ? Number(tableId) : null,
        customerName: user.name,
        items: cart.map((c) => ({ itemId: c.itemId, quantity: c.quantity })),
      });
      setCart([]);
      onNotify(`Self-service order ${created.orderNumber} placed! Track it live below.`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function bookTable(e) {
    e.preventDefault();
    try {
      await api.createReservation({
        customerName: user.name,
        customerPhone: resForm.customerPhone,
        partySize: Number(resForm.partySize),
        tableId: Number(resForm.tableId || availableTables[0]?.tableId),
        reservationTime: resForm.reservationTime,
        notes: resForm.notes,
      });
      onNotify('Table reservation confirmed!', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    try {
      await api.submitFeedback({ rating, comment, orderId: orders[0]?.orderId || null });
      setComment('');
      setFeedbackList(await api.getFeedback());
      onNotify('Thank you for your feedback!', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function viewReceipt(orderId) {
    try {
      setInvoiceBill(await api.getOrderBill(orderId));
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    category === cat ? 'bg-sky-600 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative min-w-52">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                className="w-full rounded-xl border border-stone-300 py-2 pl-9 pr-3 text-xs"
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredMenu.map((item) => (
              <div
                key={item.itemId}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex justify-between text-xs text-stone-500">
                    <span>{item.category}</span>
                    <span className="font-mono">{item.itemCode}</span>
                  </div>
                  <h4 className="mt-1 text-sm font-bold text-stone-900">{item.itemName}</h4>
                  <p className="mt-1 text-xs text-stone-500">{item.description}</p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5">
                  <span className="font-mono text-sm font-extrabold text-stone-900">
                    {formatINR(item.price)}
                  </span>
                  <button
                    disabled={!item.available}
                    onClick={() => addToCart(item)}
                    className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 disabled:bg-stone-300"
                  >
                    {item.available ? 'Add to Order' : 'Sold Out'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <form onSubmit={placeSelfOrder} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
              <ShoppingBag className="h-4 w-4 text-sky-600" /> Self-Service Cart
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-semibold"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
              >
                <option value="TAKEAWAY">Takeaway Pickup</option>
                <option value="DINE_IN">Dine-In Table</option>
              </select>
              {orderType === 'DINE_IN' && (
                <select
                  className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs font-semibold"
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                  required
                >
                  <option value="">Choose Table</option>
                  {availableTables.map((t) => (
                    <option key={t.tableId} value={t.tableId}>
                      {t.tableNumber} ({t.capacity}p)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="py-6 text-center text-xs text-stone-400">Your cart is empty.</p>
            ) : (
              <div className="space-y-2 border-y border-stone-100 py-3 text-xs">
                {cart.map((c) => (
                  <div key={c.itemId} className="flex justify-between">
                    <span>
                      {c.quantity}x {c.itemName}
                    </span>
                    <span className="font-mono font-semibold">{formatINR(c.price * c.quantity)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-stone-900">
                  <span>Total (incl. 5% GST)</span>
                  <span className="font-mono">{formatINR(totalWithGst)}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={cart.length === 0}
              className="mt-3 w-full rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              Place Order Now
            </button>
          </form>

          <form onSubmit={bookTable} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
              <Calendar className="h-4 w-4 text-amber-600" /> Reserve a Table ({availableTables.length} free)
            </h3>
            <div className="space-y-2.5 text-xs">
              <input
                className="w-full rounded-xl border border-stone-300 px-3 py-2"
                placeholder="Phone"
                value={resForm.customerPhone}
                onChange={(e) => setResForm({ ...resForm, customerPhone: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={resForm.partySize}
                  onChange={(e) => setResForm({ ...resForm, partySize: e.target.value })}
                  required
                />
                <select
                  className="rounded-xl border border-stone-300 px-3 py-2"
                  value={resForm.tableId || availableTables[0]?.tableId || ''}
                  onChange={(e) => setResForm({ ...resForm, tableId: e.target.value })}
                  required
                >
                  {availableTables.map((t) => (
                    <option key={t.tableId} value={t.tableId}>
                      {t.tableNumber} ({t.capacity}p)
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="datetime-local"
                className="w-full rounded-xl border border-stone-300 px-3 py-2"
                value={resForm.reservationTime}
                onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })}
                required
              />
              <button
                type="submit"
                disabled={availableTables.length === 0}
                className="w-full rounded-xl bg-amber-600 py-2 font-bold text-white hover:bg-amber-700"
              >
                Book Reservation
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold">Live Order Tracker ({orders.length})</h3>
          {orders.length === 0 ? (
            <p className="text-xs text-stone-400">Place an order above to watch live kitchen progress.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div key={ord.orderId} className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold">{ord.orderNumber}</span>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-bold text-sky-800">
                      {ord.status}
                    </span>
                  </div>
                  <div className="mt-1 text-stone-600">
                    {ord.items.map((i) => `${i.quantity}x ${i.itemName}`).join(', ')}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono font-bold">{formatINR(ord.totalAmount)}</span>
                    <button
                      onClick={() => viewReceipt(ord.orderId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1 font-semibold text-white"
                    >
                      <Receipt className="h-3 w-3" /> Digital Invoice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <MessageSquareHeart className="h-4 w-4 text-rose-600" /> Dining Feedback
          </h3>
          <form onSubmit={submitReview} className="mb-4 space-y-2.5">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-stone-600">{rating}/5 Stars</span>
            </div>
            <textarea
              rows={2}
              className="w-full rounded-xl border border-stone-300 p-2.5 text-xs"
              placeholder="Share your dining experience..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            />
            <button
              type="submit"
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              Submit Feedback
            </button>
          </form>

          <div className="space-y-2">
            {feedbackList.slice(0, 4).map((f) => (
              <div key={f.feedbackId} className="rounded-xl bg-stone-50 p-3 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span>{f.customerName || 'Guest'}</span>
                  <span className="text-amber-600">{'★'.repeat(f.rating)}</span>
                </div>
                <p className="mt-1 text-stone-600">{f.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ThermalInvoiceModal bill={invoiceBill} onClose={() => setInvoiceBill(null)} />
    </div>
  );
}
