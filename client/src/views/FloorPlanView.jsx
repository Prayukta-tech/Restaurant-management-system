import { useState } from 'react';
import { CalendarPlus, CheckCircle2, Plus, Users, X } from 'lucide-react';
import { api, formatINR } from '../api';

const STATUS_STYLE = {
  AVAILABLE: 'border-emerald-500/80 bg-emerald-950/45 text-emerald-50',
  OCCUPIED: 'border-rose-500/80 bg-rose-950/45 text-rose-50',
  RESERVED: 'border-amber-500/80 bg-amber-950/45 text-amber-50',
  CLEANING: 'border-sky-500/80 bg-sky-950/45 text-sky-50',
};

const BADGE_STYLE = {
  AVAILABLE: 'bg-emerald-600 text-white',
  OCCUPIED: 'bg-rose-600 text-white',
  RESERVED: 'bg-amber-600 text-white',
  CLEANING: 'bg-sky-600 text-white',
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {sections.map((sec) => (
            <button
              key={sec}
              onClick={() => setSectionFilter(sec)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                sectionFilter === sec
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-600" /> Available (
            {tables.filter((t) => t.status === 'AVAILABLE').length})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-rose-800">
            <span className="h-2 w-2 rounded-full bg-rose-600" /> Occupied (
            {tables.filter((t) => t.status === 'OCCUPIED').length})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">
            <span className="h-2 w-2 rounded-full bg-amber-600" /> Reserved (
            {tables.filter((t) => t.status === 'RESERVED').length})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">
            <span className="h-2 w-2 rounded-full bg-sky-600" /> Cleaning (
            {tables.filter((t) => t.status === 'CLEANING').length})
          </span>

          <button
            onClick={() => {
              const firstFree = tables.find((t) => t.status === 'AVAILABLE');
              setResForm((prev) => ({ ...prev, tableId: firstFree ? String(firstFree.tableId) : '' }));
              setShowResModal(true);
            }}
            className="ml-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-amber-700"
          >
            <CalendarPlus className="h-4 w-4" /> New Reservation
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {visibleTables.map((table) => (
          <div
            key={table.tableId}
            className={`flex flex-col justify-between rounded-2xl border-2 p-4 shadow-sm transition ${
              STATUS_STYLE[table.status] || 'border-stone-200 bg-white'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-lg font-extrabold">{table.tableNumber}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${BADGE_STYLE[table.status]}`}>
                  {table.status}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs opacity-80">
                <span>{table.section}</span>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Users className="h-3.5 w-3.5" /> {table.capacity} Seats
                </span>
              </div>

              {table.activeOrder && (
                <div className="mt-3 rounded-xl bg-white/80 p-2.5 text-xs shadow-inner">
                  <div className="flex justify-between font-bold">
                    <span className="font-mono">{table.activeOrder.orderNumber}</span>
                    <span>{formatINR(table.activeOrder.totalAmount)}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-stone-600">
                    Stage: {table.activeOrder.status}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {canUpdateStatus && (
                <select
                  className="w-full rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800"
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
                className="w-full rounded-lg bg-stone-900 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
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
          className="flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Table #</label>
            <input
              className="w-28 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
              placeholder="T-11"
              value={newTable.tableNumber}
              onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Capacity</label>
            <input
              type="number"
              min="1"
              className="w-24 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
              value={newTable.capacity}
              onChange={(e) => setNewTable({ ...newTable, capacity: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Section</label>
            <select
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
          >
            <Plus className="h-4 w-4" /> Add Dining Table
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-stone-900">
          Active &amp; Upcoming Reservations ({reservations.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="py-2.5 pr-4">Guest</th>
                <th className="py-2.5 pr-4">Table</th>
                <th className="py-2.5 pr-4">Party</th>
                <th className="py-2.5 pr-4">Time</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {reservations.map((r) => (
                <tr key={r.reservationId}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-stone-900">{r.customerName}</div>
                    <div className="text-xs text-stone-500">{r.customerPhone}</div>
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold">
                    {r.tableNumber} ({r.section})
                  </td>
                  <td className="py-3 pr-4">{r.partySize} guests</td>
                  <td className="py-3 pr-4 text-xs text-stone-600">
                    {new Date(r.reservationTime).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex gap-2">
                      {r.status === 'CONFIRMED' && (
                        <>
                          <button
                            onClick={() => handleReservationAction(r.reservationId, 'SEATED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Seat Guest
                          </button>
                          <button
                            onClick={() => handleReservationAction(r.reservationId, 'CANCELLED')}
                            className="rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {r.status === 'SEATED' && (
                        <button
                          onClick={() => handleReservationAction(r.reservationId, 'COMPLETED')}
                          className="rounded-lg bg-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-300"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowResModal(false)}
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">Book Dining Table</h3>
              <button onClick={() => setShowResModal(false)} className="rounded-lg p-1 hover:bg-stone-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateReservation} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">Guest Name</label>
                <input
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  value={resForm.customerName}
                  onChange={(e) => setResForm({ ...resForm, customerName: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">Phone</label>
                  <input
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    value={resForm.customerPhone}
                    onChange={(e) => setResForm({ ...resForm, customerPhone: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">Party Size</label>
                  <input
                    type="number"
                    min="1"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    value={resForm.partySize}
                    onChange={(e) => setResForm({ ...resForm, partySize: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">Available Table</label>
                <select
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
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
                <label className="mb-1 block text-xs font-semibold text-stone-600">Reservation Date &amp; Time</label>
                <input
                  type="datetime-local"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  value={resForm.reservationTime}
                  onChange={(e) => setResForm({ ...resForm, reservationTime: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600">Notes</label>
                <input
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  placeholder="Special occasion, dietary notes..."
                  value={resForm.notes}
                  onChange={(e) => setResForm({ ...resForm, notes: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-700"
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
