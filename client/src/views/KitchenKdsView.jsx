import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChefHat, Clock, Flame, RefreshCw } from 'lucide-react';
import { api } from '../api';

function ElapsedTimer({ since }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const mins = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000));
  const urgent = mins >= 15;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
        urgent ? 'bg-rose-600 text-white' : 'bg-stone-800 text-stone-200'
      }`}
    >
      <Clock className="h-3 w-3" /> {mins}m
    </span>
  );
}

const COLUMNS = [
  { status: 'CONFIRMED', label: 'QUEUED (New KOT)', accent: 'border-amber-500', btnLabel: 'Start Cooking' },
  { status: 'PREPARING', label: 'COOKING (Active)', accent: 'border-sky-500', btnLabel: 'Mark Ready' },
  { status: 'READY', label: 'READY FOR PICKUP', accent: 'border-emerald-500', btnLabel: 'Bump / Served' },
];

export function KitchenKdsView({ tickets, lowStockItems, onRefresh, onNotify }) {
  async function bumpTicket(orderId) {
    try {
      await api.bumpKdsTicket(orderId);
      onNotify('KDS ticket advanced.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function advanceItem(orderId, itemId, nextStatus) {
    try {
      await api.updateOrderItemStatus(orderId, itemId, nextStatus);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-5">
      {lowStockItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Low-Stock Kitchen Alerts:
            <span className="font-normal">
              {lowStockItems.map((i) => `${i.itemName} (${i.stockQuantity} ${i.unit})`).join(' · ')}
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
            <ChefHat className="h-5 w-5 text-amber-600" /> Live Kitchen Display System (KDS)
          </h3>
          <p className="text-xs text-stone-500">
            Real-time Socket.io KOT stream · Tap an item or bump the entire ticket
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold hover:bg-stone-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Sync KDS
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = tickets.filter((t) => t.status === col.status);
          return (
            <div key={col.status} className="flex min-h-[460px] flex-col gap-3 rounded-2xl bg-stone-200/70 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-stone-800">
                  {col.label}
                </span>
                <span className="rounded-full bg-stone-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <div className="flex flex-1 items-center justify-center text-xs font-medium text-stone-500">
                  No tickets in {col.status}
                </div>
              ) : (
                list.map((ticket) => (
                  <div
                    key={ticket.orderId}
                    className={`rounded-2xl border-t-4 bg-white p-4 shadow-sm ${col.accent}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-extrabold text-stone-900">
                        {ticket.orderNumber}
                      </span>
                      <ElapsedTimer since={ticket.orderDatetime} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-stone-500">
                      <span className="font-semibold text-stone-700">
                        {ticket.tableNumber ? `Table ${ticket.tableNumber}` : 'TAKEAWAY'}
                      </span>
                      <span>{ticket.customerName || 'Guest'}</span>
                    </div>

                    <div className="my-3 space-y-2 border-y border-stone-100 py-3">
                      {ticket.items
                        .filter((i) => i.itemStatus !== 'CANCELLED')
                        .map((item) => (
                          <div
                            key={item.orderItemId}
                            className="flex items-start justify-between gap-2 rounded-xl bg-stone-50 p-2 text-xs"
                          >
                            <div>
                              <div className="font-bold text-stone-900">
                                {item.quantity}x {item.itemName}
                              </div>
                              {item.notes && (
                                <div className="mt-0.5 font-semibold text-amber-700">
                                  Note: {item.notes}
                                </div>
                              )}
                            </div>

                            {item.itemStatus === 'QUEUED' && (
                              <button
                                onClick={() => advanceItem(ticket.orderId, item.orderItemId, 'COOKING')}
                                className="rounded-lg bg-sky-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-sky-700"
                              >
                                Cook
                              </button>
                            )}
                            {item.itemStatus === 'COOKING' && (
                              <button
                                onClick={() => advanceItem(ticket.orderId, item.orderItemId, 'READY')}
                                className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                              >
                                Ready
                              </button>
                            )}
                            {item.itemStatus === 'READY' && (
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                READY
                              </span>
                            )}
                          </div>
                        ))}
                    </div>

                    <button
                      onClick={() => bumpTicket(ticket.orderId)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-white transition ${
                        col.status === 'READY'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : col.status === 'PREPARING'
                          ? 'bg-sky-600 hover:bg-sky-700'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      {col.status === 'PREPARING' ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Flame className="h-4 w-4" />
                      )}
                      {col.btnLabel}
                    </button>
                  </div>
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
