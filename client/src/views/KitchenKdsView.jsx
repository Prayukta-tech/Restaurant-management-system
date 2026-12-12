import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChefHat, Clock, Flame, RefreshCw } from 'lucide-react';
import { api } from '../api';

function ElapsedTimer({ since }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const totalSecs = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const urgent = mins >= 15;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
        urgent
          ? 'animate-pulse border-rose-500/50 bg-rose-500/20 text-rose-300'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      }`}
    >
      <Clock className="h-3 w-3" /> {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
}

const COLUMNS = [
  {
    status: 'CONFIRMED',
    label: 'QUEUED (New KOT)',
    accent: 'border-t-amber-500',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    btnLabel: 'Start Cooking',
  },
  {
    status: 'PREPARING',
    label: 'COOKING (Active)',
    accent: 'border-t-sky-500',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
    btnLabel: 'Mark Ready',
  },
  {
    status: 'READY',
    label: 'READY FOR PICKUP',
    accent: 'border-t-emerald-500',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    btnLabel: 'Bump / Served',
  },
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-400" />
            Low-Stock Kitchen Alerts:
            <span className="font-normal text-rose-100">
              {lowStockItems.map((i) => `${i.itemName} (${i.stockQuantity} ${i.unit})`).join(' · ')}
            </span>
          </div>
        </div>
      )}

      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <ChefHat className="h-5 w-5 text-amber-400" /> Live Kitchen Display System (KDS)
          </h3>
          <p className="text-xs text-zinc-400">
            Real-time Socket.io KOT stream · Tap an item stage or bump the entire ticket
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Sync KDS
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = tickets.filter((t) => t.status === col.status);
          return (
            <div
              key={col.status}
              className="flex min-h-[480px] flex-col gap-3 rounded-3xl border border-amber-500/15 bg-[#16100C]/80 p-4 backdrop-blur-md"
            >
              <div className="flex items-center justify-between border-b border-amber-500/15 pb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-100">
                  {col.label}
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${col.badge}`}>
                  {list.length}
                </span>
              </div>

              {list.length === 0 ? (
                <div className="flex flex-1 items-center justify-center text-xs font-medium text-zinc-500">
                  No tickets in {col.status}
                </div>
              ) : (
                list.map((ticket) => (
                  <div
                    key={ticket.orderId}
                    className={`glass-panel rounded-2xl border-t-4 p-4 ${col.accent}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-extrabold text-white">
                        {ticket.orderNumber}
                      </span>
                      <ElapsedTimer since={ticket.orderDatetime} />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-semibold text-amber-300">
                        {ticket.tableNumber ? `Table ${ticket.tableNumber}` : 'TAKEAWAY'}
                      </span>
                      <span>{ticket.customerName || 'Guest'}</span>
                    </div>

                    <div className="my-3 space-y-2 border-y border-white/10 py-3">
                      {ticket.items
                        .filter((i) => i.itemStatus !== 'CANCELLED')
                        .map((item) => (
                          <div
                            key={item.orderItemId}
                            className="flex items-start justify-between gap-2 rounded-xl border border-amber-500/15 bg-[#120D0A]/75 p-2.5 text-xs"
                          >
                            <div>
                              <div className="font-bold text-white">
                                {item.quantity}x {item.itemName}
                              </div>
                              {item.notes && (
                                <div className="mt-0.5 font-semibold text-amber-400">
                                  Note: {item.notes}
                                </div>
                              )}
                            </div>

                            {item.itemStatus === 'QUEUED' && (
                              <button
                                onClick={() => advanceItem(ticket.orderId, item.orderItemId, 'COOKING')}
                                className="rounded-lg bg-sky-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-sky-500"
                              >
                                Cook
                              </button>
                            )}
                            {item.itemStatus === 'COOKING' && (
                              <button
                                onClick={() => advanceItem(ticket.orderId, item.orderItemId, 'READY')}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500"
                              >
                                Ready
                              </button>
                            )}
                            {item.itemStatus === 'READY' && (
                              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                READY
                              </span>
                            )}
                          </div>
                        ))}
                    </div>

                    <button
                      onClick={() => bumpTicket(ticket.orderId)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white shadow transition ${
                        col.status === 'READY'
                          ? 'bg-emerald-600 hover:bg-emerald-500'
                          : col.status === 'PREPARING'
                          ? 'bg-sky-600 hover:bg-sky-500'
                          : 'bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110'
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
