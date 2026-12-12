import { useState } from 'react';
import {
  Armchair,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Crown,
  Flame,
  Plus,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { api, formatINR } from '../api';

const STATUS_STYLE = {
  AVAILABLE:
    'border-emerald-500/35 bg-gradient-to-b from-emerald-950/45 via-[#17120F]/90 to-[#140E0B]/95 hover:border-emerald-400/65 hover:shadow-[0_14px_34px_-12px_rgba(16,185,129,0.28)]',
  OCCUPIED:
    'border-rose-500/45 bg-gradient-to-b from-rose-950/50 via-[#1C1210]/90 to-[#140E0B]/95 hover:border-rose-400/70 hover:shadow-[0_14px_34px_-12px_rgba(244,63,94,0.32)]',
  RESERVED:
    'border-amber-500/45 bg-gradient-to-b from-amber-950/50 via-[#1D150E]/90 to-[#140E0B]/95 hover:border-amber-400/70 hover:shadow-[0_14px_34px_-12px_rgba(245,158,11,0.3)]',
  CLEANING:
    'border-sky-500/40 bg-gradient-to-b from-sky-950/45 via-[#13161B]/90 to-[#140E0B]/95 hover:border-sky-400/65 hover:shadow-[0_14px_34px_-12px_rgba(56,189,248,0.28)]',
};

const BADGE_STYLE = {
  AVAILABLE: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  OCCUPIED: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
  RESERVED: 'border-amber-500/45 bg-amber-500/15 text-[#FDE68A]',
  CLEANING: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
};

const SEAT_DOT_COLOR = {
  AVAILABLE: 'bg-emerald-400/75',
  OCCUPIED: 'bg-rose-400/85',
  RESERVED: 'bg-amber-400/85',
  CLEANING: 'bg-sky-400/75',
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
    <div className="animate-fade-up space-y-6">
      {/* KPI Stat Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-amber-400/35">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Tables Available
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Armchair className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-400">
            {availableCount} <span className="text-sm font-normal text-amber-200/40">/ {tables.length}</span>
          </div>
          <div className="mt-1 text-xs text-amber-100/65">Ready for immediate walk-ins</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-amber-400/35">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Live Occupancy
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-[#F59E0B]">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-[#FDE68A]">{occupancyPct}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#120D0A]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#EA580C] transition-all duration-500"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
          <div className="mt-1.5 text-xs text-amber-100/65">{occupiedCount} tables actively dining</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-amber-400/35">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Dining Capacity
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-[#FDE68A]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-300">{totalSeats}</div>
          <div className="mt-1 text-xs text-amber-100/65">Across {sections.length - 1} royal dining zones</div>
        </div>

        <div className="glass-panel rounded-2xl p-4 transition hover:-translate-y-0.5 hover:border-amber-400/35">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Reservations
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-extrabold text-sky-400">
            {reservations.filter((r) => r.status === 'CONFIRMED').length}
          </div>
          <div className="mt-1 text-xs text-amber-100/65">Confirmed upcoming arrivals</div>
        </div>
      </div>

      {/* Section Filter & Status Legend Bar */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          {sections.map((sec) => (
            <button
              key={sec}
              onClick={() => setSectionFilter(sec)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                sectionFilter === sec
                  ? 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white shadow-md shadow-amber-500/20'
                  : 'border border-amber-500/15 bg-[#120D0A]/75 text-amber-100/70 hover:border-amber-400/40 hover:text-[#FDE68A]'
              }`}
            >
              {sec === 'VIP' && <Crown className="h-3.5 w-3.5 text-[#FDE68A]" />}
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[#FDE68A]">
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
            className="btn-royal-sheen ml-2 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-amber-500/20 transition hover:brightness-110 active:scale-[0.98]"
          >
            <CalendarPlus className="h-4 w-4" /> New Reservation
          </button>
        </div>
      </div>

      {/* Royal Floor Plan Table Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {visibleTables.map((table) => {
          const seatCount = Math.min(table.capacity, 10);
          return (
            <div
              key={table.tableId}
              className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-lg backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 ${
                STATUS_STYLE[table.status] || 'border-amber-500/20 bg-[#1A130F]'
              }`}
            >
              {/* Top specular gold hairline */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FDE68A]/35 to-transparent" />

              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-xl font-extrabold tracking-wide text-white">
                      {table.tableNumber}
                    </span>
                    {table.section === 'VIP' && (
                      <Crown className="h-3.5 w-3.5 text-[#FDE68A]" title="VIP Lounge" />
                    )}
                  </div>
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

                <div className="mt-1.5 flex items-center justify-between text-xs text-amber-100/65">
                  <span>{table.section}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-100/90">
                    <Users className="h-3.5 w-3.5 text-[#F59E0B]" /> {table.capacity} Seats
                  </span>
                </div>

                {/* Visual Seat Pips */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.06] bg-black/30 px-2.5 py-2">
                  {Array.from({ length: seatCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-2 rounded-full ${SEAT_DOT_COLOR[table.status] || 'bg-amber-400/70'}`}
                    />
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-amber-200/50">
                    {table.capacity}P
                  </span>
                </div>

                {table.activeOrder && (
                  <div className="mt-3 rounded-xl border border-amber-500/20 bg-[#120D0A]/80 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="whitespace-nowrap font-mono text-[11px] font-bold text-white">
                        {table.activeOrder.orderNumber}
                      </span>
                      <span className="whitespace-nowrap font-mono text-xs font-extrabold text-[#FDE68A]">
                        {formatINR(table.activeOrder.totalAmount)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-amber-200/75">
                      <Sparkles className="h-3 w-3 text-[#F59E0B]" />
                      <span>Stage: {table.activeOrder.status}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {canUpdateStatus && (
                  <select
                    className="input-dark w-full rounded-xl px-2.5 py-1.5 text-[11px] font-semibold"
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
                  className={`btn-royal-sheen inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition active:scale-[0.98] ${
                    table.activeOrder
                      ? 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C] text-white shadow-md shadow-amber-500/20'
                      : 'border border-amber-500/25 bg-[#1E1611]/90 text-[#FDE68A] hover:border-amber-400/50 hover:bg-amber-500/15'
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {table.activeOrder ? 'View / Add Items' : 'Punch Order (POS)'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {canManageTables && (
        <form
          onSubmit={handleAddTable}
          className="glass-panel flex flex-wrap items-end gap-3 rounded-2xl p-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-amber-200/75">Table #</label>
            <input
              className="input-dark w-28 rounded-xl px-3 py-2 text-sm"
              placeholder="T-11"
              value={newTable.tableNumber}
              onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-amber-200/75">Capacity</label>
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
            <label className="mb-1 block text-xs font-semibold text-amber-200/75">Section</label>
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-4 py-2 text-xs font-bold text-[#FDE68A] transition hover:bg-amber-500/25"
          >
            <Plus className="h-4 w-4" /> Add Dining Table
          </button>
        </form>
      )}

      {/* Reservations Table */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-amber-50">
            <CalendarClock className="h-4 w-4 text-[#F59E0B]" />
            Active &amp; Upcoming Reservations ({reservations.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-amber-500/15 text-[11px] font-bold uppercase tracking-wider text-amber-200/65">
                <th className="py-3 pr-4">Guest</th>
                <th className="py-3 pr-4">Table</th>
                <th className="py-3 pr-4">Party</th>
                <th className="py-3 pr-4">Time</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-500/10">
              {reservations.map((r) => (
                <tr key={r.reservationId} className="transition hover:bg-amber-500/[0.03]">
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/15 font-display text-xs font-bold text-[#FDE68A]">
                        {r.customerName?.[0] || 'G'}
                      </span>
                      <div>
                        <div className="font-semibold text-white">{r.customerName}</div>
                        <div className="font-mono text-xs text-amber-200/60">{r.customerPhone}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 font-mono font-bold text-[#FDE68A]">
                    {r.tableNumber}{' '}
                    <span className="font-sans text-xs font-normal text-amber-200/60">({r.section})</span>
                  </td>
                  <td className="py-3.5 pr-4 text-amber-100/85">{r.partySize} guests</td>
                  <td className="py-3.5 pr-4 text-xs text-amber-200/70">
                    {new Date(r.reservationTime).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="rounded-full border border-amber-500/25 bg-[#120D0A] px-2.5 py-0.5 text-[11px] font-bold text-[#FDE68A]">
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
                          className="rounded-xl border border-amber-500/25 bg-[#1E1611] px-3 py-1.5 text-xs font-bold text-[#FDE68A] hover:bg-amber-500/15"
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
              <h3 className="font-display text-lg font-bold text-[#FDE68A]">Book Dining Table</h3>
              <button onClick={() => setShowResModal(false)} className="rounded-xl p-1.5 text-amber-200/70 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateReservation} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-amber-200/75">Guest Name</label>
                <input
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  value={resForm.customerName}
                  onChange={(e) => setResForm({ ...resForm, customerName: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-200/75">Phone</label>
                  <input
                    className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                    value={resForm.customerPhone}
                    onChange={(e) => setResForm({ ...resForm, customerPhone: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-200/75">Party Size</label>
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
                <label className="mb-1 block text-xs font-semibold text-amber-200/75">Available Table</label>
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
                <label className="mb-1 block text-xs font-semibold text-amber-200/75">Reservation Date &amp; Time</label>
                <input
                  type="datetime-local"
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  value={resForm.reservationTime}
                  onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-amber-200/75">Notes</label>
                <input
                  className="input-dark w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="Special occasion, dietary notes..."
                  value={resForm.notes}
                  onChange={(e) => setResForm({ ...resForm, notes: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="btn-royal-sheen w-full rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#EA580C] py-2.5 text-sm font-bold text-white shadow-lg shadow-amber-500/20 hover:brightness-110"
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
