import { useState } from 'react';
import { CalendarClock, CalendarPlus, CheckCircle2, Plus, Sparkles, Users, X } from 'lucide-react';
import { api, formatINR } from '../api';

const STATUS_STYLE = {
  AVAILABLE: 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/50 to-zinc-950/90 hover:border-emerald-400/70',
  OCCUPIED: 'border-rose-500/45 bg-gradient-to-b from-rose-950/50 to-zinc-950/90 hover:border-rose-400/70',
  RESERVED: 'border-amber-500/45 bg-gradient-to-b from-amber-950/50 to-zinc-950/90 hover:border-amber-400/70',
  CLEANING: 'border-sky-500/45 bg-gradient-to-b from-sky-950/50 to-zinc-950/90 hover:border-sky-400/70',
};

const BADGE_STYLE = {
  AVAILABLE: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  OCCUPIED: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  RESERVED: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  CLEANING: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
};

export function FloorPlanView({ user, tables, reservations, onOpenPosForTable, onRefresh, onNotify }) {
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [showResModal, setShowResModal] = useState(false);
  const [resForm, setResForm] = useState({
    customerName: '',
    customerPhone: '',
    partySize: '2',
    tableId: '',
    reservationTime: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    notes: '',
  });
  const [newTable, setNewTable] = useState({ tableNumber: '', capacity: '4', section: 'Main Hall' });

  const canManageTables = ['ADMIN', 'MANAGER'].includes(user.role);
  const canUpdateStatus = ['ADMIN', 'MANAGER', 'WAITER', 'CASHIER'].includes(user.role);

  const sections = ['ALL', ...new Set(tables.map((t) => t.section))];
  const visibleTables = sectionFilter === 'ALL' ? tables : tables.filter((t) => t.section === sectionFilter);

  const occupiedCount = tables.filter((t) => t.status === 'OCCUPIED').length;
  const availableCount = tables.filter((t) => t.status === 'AVAILABLE').length;
  const totalSeats = tables.reduce((sum, t) => sum + t.capacity, 0);
  const occupancyPct = tables.length ? Math.round((occupiedCount / tables.length) * 100) : 0;

  async function handleStatusChange(tableId, status, requireAvailable = false) {
    try {
      await api.updateTableStatus(tableId, { status, requireAvailable });
      onNotify(`Table status updated to ${status}`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleCreateReservation(e) {
    e.preventDefault();
    try {
      await api.createReservation({
        ...resForm,
        partySize: Number(resForm.partySize),
        tableId: Number(resForm.tableId),
      });
      setShowResModal(false);
      setResForm({
        customerName: '',
        customerPhone: '',
        partySize: '2',
        tableId: '',
        reservationTime: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
        notes: '',
      });
      onNotify('Reservation confirmed and table marked RESERVED.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleReservationAction(reservationId, status) {
    try {
      await api.updateReservation(reservationId, { status });
      onNotify(`Reservation marked ${status}.`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleAddTable(e) {
    e.preventDefault();
    try {
      await api.createTable({
        tableNumber: newTable.tableNumber,
        capacity: Number(newTable.capacity),
        section: newTable.section,
      });
      setNewTable({ tableNumber: '', capacity: '4', section: 'Main Hall' });
      onNotify('Dining table added.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Tables Available</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
            {availableCount} <span className="text-sm font-normal text-zinc-500">/ {tables.length}</span>
          </div>
          <div className="mt-1 text-xs text-zinc-400">Ready for immediate walk-ins</div>
        </div>
        <div className="glass-panel rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-white/20">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Live Occupancy</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white">{occupancyPct}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
          <div className="mt-1 text-xs text-zinc-400">{occupiedCount} tables actively dining</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Dining Capacity</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-400">{totalSeats}</div>
          <div className="mt-1 text-xs text-zinc-400">Across {sections.length - 1} dining zones</div>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Reservations</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-sky-400">
            {reservations.filter((r) => r.status === 'CONFIRMED').length}
          </div>
          <div className="mt-1 text-xs text-zinc-400">Confirmed upcoming arrivals</div>
        </div>
      </div>

      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {sections.map((sec) => (
            <button
              key={sec}
              onClick={() => setSectionFilter(sec)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                sectionFilter === sec
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow'
                  : 'border border-white/10 bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" /> Available ({availableCount})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-rose-300">
            <span className="h-2 w-2 rounded-full bg-rose-400" /> Occupied ({occupiedCount})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Reserved (
            {tables.filter((t) => t.status === 'RESERVED').length})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-sky-300">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Cleaning (
            {tables.filter((t) => t.status === 'CLEANING').length})
          </span>

          <button
            onClick={() => {
              const firstFree = tables.find((t) => t.status === 'AVAILABLE');
              setResForm((prev) => ({ ...prev, tableId: firstFree ? String(firstFree.tableId) : '' }));
              setShowResModal(true);
            }}
            className="ml-2 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-amber-500/20 transition hover:brightness-110"
          >
            <CalendarPlus className="h-4 w-4" /> New Reservation
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {visibleTables.map((table) => (
          <div
            key={table.tableId}
            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-lg transition-all duration-200 hover:-translate-y-0.5 ${
              STATUS_STYLE[table.status] || 'border-white/10 bg-zinc-900'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xl font-extrabold text-white">{table.tableNumber}</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                    BADGE_STYLE[table.status]
                  }`}
                >
                  {table.status === 'OCCUPIED' && (
                    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-rose-400" />
                  )}
                  {table.status}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-400">
                <span>{table.section}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-zinc-300">
                  <Users className="h-3.5 w-3.5" /> {table.capacity} Seats
                </span>
              </div>

              {table.activeOrder && (
                <div className="mt-3 rounded-xl border border-white/10 bg-black/60 p-3 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span className="font-mono">{table.activeOrder.orderNumber}</span>
                    <span className="font-mono text-amber-400">{formatINR(table.activeOrder.totalAmount)}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                    <Sparkles className="h-3 w-3 text-amber-400" /> Stage: {table.activeOrder.status}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {canUpdateStatus && (
                <select
                  className="input-dark w-full rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                  value={table.status}
                  onChange={(e) => handleStatusChange(table.tableId, e.target.value, e.target.value === 'OCCUPIED')}
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="OCCUPIED">OCCUPIED</option>
                  <option value="RESERVED">RESERVED</option>
                  <option value="CLEANING">CLEANING</option>
                </select>
              )}

              <button
                onClick={() => onOpenPosForTable(table.tableId)}
                className="w-full rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {table.activeOrder ? 'View / Add Items' : 'Punch Order (POS)'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {canManageTables && (
        <form
          onSubmit={handleAddTable}
          className="glass-panel flex flex-wrap items-end gap-3 rounded-2xl p-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">Table #</label>
            <input
              className="input-dark w-28 rounded-xl px-3 py-2 text-sm"
              placeholder="T-11"
              value={newTable.tableNumber}
              onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">Capacity</label>
            <input
              type="number"
              min="1"
              className="input-dark w-24 rounded-xl px-3 py-2 text-sm"
              value={newTable.capacity}
              onChange={(e) => setNewTable({ ...newTable, capacity: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-zinc-400">Section</label>
            <select
              className="input-dark rounded-xl px-3 py-2 text-sm"
              value={newTable.section}
              onChange={(e) => setNewTable({ ...newTable, section: e.target.value })}
            >
              <option value="Main Hall">Main Hall</option>
              <option value="Patio">Patio</option>
              <option value="VIP">VIP</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-zinc-800 px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-700"
          >
            <Plus className="h-4 w-4" /> Add Dining Table
          </button>
        </form>
      )}

      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-white">
            <CalendarClock className="h-4 w-4 text-amber-400" />
            Active &amp; Upcoming Reservations ({reservations.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <th className="py-3 pr-4">Guest</th>
                <th className="py-3 pr-4">Table</th>
                <th className="py-3 pr-4">Party</th>
                <th className="py-3 pr-4">Time</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {reservations.map((r) => (
                <tr key={r.reservationId} className="transition hover:bg-white/[0.02]">
                  <td className="py-3.5 pr-4">
                    <div className="font-semibold text-white">{r.customerName}</div>
                    <div className="font-mono text-xs text-zinc-400">{r.customerPhone}</div>
                  </td>
                  <td className="py-3.5 pr-4 font-mono font-bold text-amber-300">
                    {r.tableNumber} <span className="font-sans text-xs font-normal text-zinc-400">({r.section})</span>
                  </td>
                  <td className="py-3.5 pr-4 text-zinc-300">{r.partySize} guests</td>
                  <td className="py-3.5 pr-4 text-xs text-zinc-400">
                    {new Date(r.reservationTime).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full border border-white/10 bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold text-zinc-200">
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <div className="flex gap-2">
                      {r.status === 'CONFIRMED' && (
                        <>
                          <button
                            onClick={() => handleReservationAction(r.reservationId, 'SEATED')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Seat Guest
                          </button>
                          <button
                            onClick={() => handleReservationAction(r.reservationId, 'CANCELLED')}
                            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {r.status === 'SEATED' && (
                        <button
                          onClick={() => handleReservationAction(r.reservationId, 'COMPLETED')}
                          className="rounded-xl border border-white/10 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-700"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showResModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowResModal(false)}
        >
          <div className="glass-panel w-full max-w-md rounded-3xl p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Book Dining Table</h3>
              <button onClick={() => setShowResModal(false)} className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateReservation} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">Guest Name</label>
                <input
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  value={resForm.customerName}
                  onChange={(e) => setResForm({ ...resForm, customerName: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-400">Phone</label>
                  <input
                    className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                    value={resForm.customerPhone}
                    onChange={(e) => setResForm({ ...resForm, customerPhone: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-400">Party Size</label>
                  <input
                    type="number"
                    min="1"
                    className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                    value={resForm.partySize}
                    onChange={(e) => setResForm({ ...resForm, partySize: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">Available Table</label>
                <select
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  value={resForm.tableId}
                  onChange={(e) => setResForm({ ...resForm, tableId: e.target.value })}
                  required
                >
                  <option value="">Select a table...</option>
                  {tables.map((t) => (
                    <option key={t.tableId} value={t.tableId} disabled={t.status !== 'AVAILABLE'}>
                      {t.tableNumber} — {t.capacity} seats ({t.section}) [{t.status}]
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">Reservation Date &amp; Time</label>
                <input
                  type="datetime-local"
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  value={resForm.reservationTime}
                  onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">Notes</label>
                <input
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="Special occasion, dietary notes..."
                  value={resForm.notes}
                  onChange={(e) => setResForm({ ...resForm, notes: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-amber-500/20 hover:brightness-110"
              >
                Confirm Reservation
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
