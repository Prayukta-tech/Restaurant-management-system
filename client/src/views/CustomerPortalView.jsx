import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, MessageSquareHeart, Receipt, Search, ShoppingBag, Sparkles, Star } from 'lucide-react';
import { api, formatINR, formatTime12h } from '../api';
import { ThermalInvoiceModal } from '../components/ThermalInvoiceModal';

export function CustomerPortalView({
  user,
  menu,
  tables,
  reservations = [],
  orders,
  settings,
  onRefresh,
  onNotify,
}) {
  const myResStorageKey = `rms_guest_res_${user.userId}`;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('TAKEAWAY');
  const [tableId, setTableId] = useState('');
  const [resForm, setResForm] = useState({
    customerPhone: user.username === 'customer' ? '+91-9876543210' : '',
    partySize: '2',
    tableId: '',
    reservationTime: new Date(Date.now() + 7200000).toISOString().slice(0, 16),
    notes: '',
  });
  const [myBookedIds, setMyBookedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`rms_guest_res_${user.userId}`) || '[]');
    } catch {
      return [];
    }
  });
  const [lastBookedBanner, setLastBookedBanner] = useState(null);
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
      const targetTableId = Number(resForm.tableId || availableTables[0]?.tableId);
      const created = await api.createReservation({
        customerName: user.name,
        customerPhone: resForm.customerPhone,
        partySize: Number(resForm.partySize),
        tableId: targetTableId,
        reservationTime: resForm.reservationTime,
        notes: resForm.notes,
      });
      const updatedIds = [...new Set([created.reservationId, ...myBookedIds])];
      setMyBookedIds(updatedIds);
      localStorage.setItem(myResStorageKey, JSON.stringify(updatedIds));
      setLastBookedBanner(
        `Confirmed! Table ${created.tableNumber} reserved for ${created.partySize} guests.`
      );
      setResForm((prev) => ({ ...prev, tableId: '', notes: '' }));
      onNotify(`Reservation confirmed for Table ${created.tableNumber}!`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function cancelMyReservation(reservationId) {
    try {
      await api.updateReservation(reservationId, { status: 'CANCELLED' });
      onNotify('Reservation cancelled and table released.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  const myReservations = useMemo(() => {
    const lowerName = (user.name || '').trim().toLowerCase();
    return reservations.filter(
      (r) =>
        myBookedIds.includes(r.reservationId) ||
        (lowerName && r.customerName?.trim().toLowerCase() === lowerName)
    );
  }, [reservations, myBookedIds, user.name]);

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
      <div className="glass-panel relative overflow-hidden rounded-3xl p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> Welcome, {user.name}
            </span>
            <h2 className="font-display mt-2.5 text-3xl font-bold text-white">
              Artisanal Indian Cuisine, Crafted Fresh
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Browse our live kitchen menu, reserve a table, and track your order in real time.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                  settings?.isOpenNow
                    ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {settings?.isOpenNow ? 'Open Now' : 'Closed'} ·{' '}
                {formatTime12h(settings?.openTime || '11:00')} – {formatTime12h(settings?.closeTime || '23:30')}
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/60 px-5 py-3 text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Tables Free Right Now
            </div>
            <div className="font-mono text-2xl font-extrabold text-emerald-400">
              {availableTables.length}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    category === cat
                      ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white'
                      : 'border border-white/10 bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative min-w-52">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <input
                className="input-dark w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {filteredMenu.map((item) => (
              <div
                key={item.itemId}
                className="glass-panel flex flex-col justify-between rounded-2xl p-4 transition hover:border-amber-500/40"
              >
                <div>
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>{item.category}</span>
                    <span className="font-mono text-zinc-500">{item.itemCode}</span>
                  </div>
                  <h4 className="mt-1.5 text-base font-bold text-white">{item.itemName}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{item.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="font-mono text-sm font-extrabold text-amber-400">
                    {formatINR(item.price)}
                  </span>
                  <button
                    disabled={!item.available}
                    onClick={() => addToCart(item)}
                    className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:brightness-110 disabled:bg-zinc-800 disabled:text-zinc-500"
                  >
                    {item.available ? 'Add to Order' : 'Sold Out'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <form onSubmit={placeSelfOrder} className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
              <ShoppingBag className="h-4 w-4 text-amber-400" /> Self-Service Cart
            </h3>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                className="input-dark rounded-xl px-2.5 py-2 text-xs font-semibold"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
              >
                <option value="TAKEAWAY">Takeaway Pickup</option>
                <option value="DINE_IN">Dine-In Table</option>
              </select>
              {orderType === 'DINE_IN' && (
                <select
                  className="input-dark rounded-xl px-2.5 py-2 text-xs font-semibold"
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
              <p className="py-6 text-center text-xs text-zinc-500">Your cart is empty.</p>
            ) : (
              <div className="space-y-2 border-y border-white/10 py-3 text-xs">
                {cart.map((c) => (
                  <div key={c.itemId} className="flex justify-between text-zinc-300">
                    <span>
                      <strong className="text-white">{c.quantity}x</strong> {c.itemName}
                    </span>
                    <span className="font-mono font-semibold text-white">
                      {formatINR(c.price * c.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 font-bold text-white">
                  <span>Total (incl. 5% GST)</span>
                  <span className="font-mono text-amber-400">{formatINR(totalWithGst)}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={cart.length === 0}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-xs font-bold text-white hover:brightness-110 disabled:opacity-45"
            >
              Place Order Now
            </button>
          </form>

          <form onSubmit={bookTable} className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
              <Calendar className="h-4 w-4 text-amber-400" /> Reserve a Table ({availableTables.length} free)
            </h3>
            {lastBookedBanner && (
              <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                {lastBookedBanner}
              </div>
            )}
            <div className="space-y-2.5 text-xs">
              <input
                className="input-dark w-full rounded-xl px-3 py-2"
                placeholder="Your phone (e.g. +91-98XXXXXXXX)"
                value={resForm.customerPhone}
                onChange={(e) => setResForm({ ...resForm, customerPhone: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  className="input-dark rounded-xl px-3 py-2"
                  value={resForm.partySize}
                  onChange={(e) => setResForm({ ...resForm, partySize: e.target.value })}
                  required
                />
                <select
                  className="input-dark rounded-xl px-3 py-2"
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
                className="input-dark w-full rounded-xl px-3 py-2"
                value={resForm.reservationTime}
                onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })}
                required
              />
              <button
                type="submit"
                disabled={availableTables.length === 0}
                className="btn-royal-sheen w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-2.5 font-bold text-white shadow hover:brightness-110 disabled:opacity-45"
              >
                Book Reservation
              </button>
            </div>
          </form>

          <div className="glass-panel rounded-2xl p-5">
            <h3 className="mb-3 flex items-center justify-between text-base font-bold text-white">
              <span>My Table Reservations</span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] text-[#FDE68A]">
                {myReservations.length}
              </span>
            </h3>
            {myReservations.length === 0 ? (
              <p className="text-xs text-zinc-400">
                No reservations under your account yet. Book a free table above!
              </p>
            ) : (
              <div className="space-y-2.5">
                {myReservations.map((res) => (
                  <div
                    key={res.reservationId}
                    className="rounded-xl border border-amber-500/20 bg-[#120D0A]/80 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-extrabold text-[#FDE68A]">
                        Table {res.tableNumber}{' '}
                        <span className="font-sans text-[11px] font-normal text-amber-200/70">
                          ({res.section})
                        </span>
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          res.status === 'CONFIRMED'
                            ? 'border-amber-500/40 bg-amber-500/15 text-[#FDE68A]'
                            : res.status === 'SEATED'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : res.status === 'CANCELLED'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                            : 'border-white/15 bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-amber-100/75">
                      <span>{res.partySize} guests</span>
                      <span className="font-mono text-[11px]">
                        {new Date(res.reservationTime).toLocaleString('en-IN')}
                      </span>
                    </div>
                    {res.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => cancelMyReservation(res.reservationId)}
                        className="mt-2.5 w-full rounded-lg border border-rose-500/30 bg-rose-500/10 py-1.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500/20"
                      >
                        Cancel Reservation
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <h3 className="mb-3 text-base font-bold text-white">Live Order Tracker ({orders.length})</h3>
          {orders.length === 0 ? (
            <p className="text-xs text-zinc-500">Place an order above to watch live kitchen progress.</p>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div key={ord.orderId} className="rounded-2xl border border-white/10 bg-black/60 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-white">{ord.orderNumber}</span>
                    <span className="rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 font-bold text-sky-300">
                      {ord.status}
                    </span>
                  </div>
                  <div className="mt-1 text-zinc-400">
                    {ord.items.map((i) => `${i.quantity}x ${i.itemName}`).join(', ')}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="font-mono font-bold text-amber-400">{formatINR(ord.totalAmount)}</span>
                    <button
                      onClick={() => viewReceipt(ord.orderId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-zinc-900 px-3 py-1 font-semibold text-white hover:bg-zinc-800"
                    >
                      <Receipt className="h-3 w-3" /> Digital Invoice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
            <MessageSquareHeart className="h-4 w-4 text-rose-400" /> Dining Feedback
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
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-zinc-400">{rating}/5 Stars</span>
            </div>
            <textarea
              rows={2}
              className="input-dark w-full rounded-xl p-2.5 text-xs"
              placeholder="Share your dining experience..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            />
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              Submit Feedback
            </button>
          </form>

          <div className="space-y-2">
            {feedbackList.slice(0, 4).map((f) => (
              <div key={f.feedbackId} className="rounded-xl border border-white/10 bg-black/60 p-3 text-xs">
                <div className="flex items-center justify-between font-bold text-white">
                  <span>{f.customerName || 'Guest'}</span>
                  <span className="text-amber-400">{'★'.repeat(f.rating)}</span>
                </div>
                <p className="mt-1 text-zinc-400">{f.comment}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ThermalInvoiceModal bill={invoiceBill} onClose={() => setInvoiceBill(null)} />
    </div>
  );
}
