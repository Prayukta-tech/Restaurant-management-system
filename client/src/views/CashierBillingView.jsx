import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Receipt, ShieldAlert, Smartphone, Wallet } from 'lucide-react';
import { api, formatINR } from '../api';
import { ThermalInvoiceModal } from '../components/ThermalInvoiceModal';

export function CashierBillingView({ orders, payments, onRefresh, onNotify }) {
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [discountType, setDiscountType] = useState('PERCENT');
  const [discountValue, setDiscountValue] = useState('0');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [releaseTableStatus, setReleaseTableStatus] = useState('AVAILABLE');
  const [idempotencyKeys, setIdempotencyKeys] = useState({});
  const [processing, setProcessing] = useState(false);
  const [invoiceBill, setInvoiceBill] = useState(null);

  const openOrders = useMemo(
    () => orders.filter((o) => !['PAID', 'CANCELLED'].includes(o.status)),
    [orders]
  );

  const selectedOrder =
    openOrders.find((o) => String(o.orderId) === String(selectedOrderId)) || openOrders[0] || null;

  const activeIdempotencyKey = selectedOrder
    ? idempotencyKeys[selectedOrder.orderId] || `pay-${selectedOrder.orderId}-v1`
    : '';

  const discountAmountPreview = useMemo(() => {
    if (!selectedOrder) return 0;
    const raw = Math.max(0, Number(discountValue) || 0);
    if (discountType === 'PERCENT') {
      return Math.min(selectedOrder.subtotal, (selectedOrder.subtotal * Math.min(100, raw)) / 100);
    }
    return Math.min(selectedOrder.subtotal, raw);
  }, [selectedOrder, discountType, discountValue]);

  const netPreview = selectedOrder ? Math.max(0, selectedOrder.subtotal - discountAmountPreview) : 0;
  const cgstPreview = netPreview * 0.025;
  const sgstPreview = netPreview * 0.025;
  const grandTotalPreview = netPreview + cgstPreview + sgstPreview;

  async function handleSettlePayment(e) {
    e.preventDefault();
    if (!selectedOrder) return;
    setProcessing(true);

    const key = activeIdempotencyKey;
    if (!idempotencyKeys[selectedOrder.orderId]) {
      setIdempotencyKeys((prev) => ({ ...prev, [selectedOrder.orderId]: key }));
    }

    try {
      const res = await api.createPayment({
        orderId: selectedOrder.orderId,
        idempotencyKey: key,
        mode: paymentMode,
        discountAmount: discountAmountPreview,
        simulateFailure,
        releaseTableStatus,
      });

      onNotify(
        res.idempotentReplay
          ? `Idempotent replay: ${res.payment.invoiceNumber} already settled.`
          : `Payment settled (${res.payment.invoiceNumber}). Table marked ${releaseTableStatus}.`,
        'success'
      );

      if (res.lowStockAlerts?.length > 0) {
        onNotify(
          `Low-Stock Triggered: ${res.lowStockAlerts.map((a) => a.itemName).join(', ')}`,
          'error'
        );
      }

      const bill = await api.getOrderBill(selectedOrder.orderId);
      setInvoiceBill(bill);
      setDiscountValue('0');
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
      await onRefresh();
    } finally {
      setProcessing(false);
    }
  }

  async function openInvoiceForOrder(orderId) {
    try {
      const bill = await api.getOrderBill(orderId);
      setInvoiceBill(bill);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="text-base font-bold text-stone-900">
            Unsettled Bills ({openOrders.length})
          </h3>
          {openOrders.length === 0 ? (
            <p className="py-10 text-center text-xs text-stone-400">
              All open dining and takeaway orders are settled!
            </p>
          ) : (
            <div className="space-y-2.5">
              {openOrders.map((ord) => {
                const isSelected = selectedOrder?.orderId === ord.orderId;
                return (
                  <button
                    key={ord.orderId}
                    type="button"
                    onClick={() => setSelectedOrderId(String(ord.orderId))}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-200'
                        : 'border-stone-200 bg-stone-50 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-extrabold text-stone-900">
                        {ord.orderNumber}
                      </span>
                      <span className="font-mono text-sm font-bold text-amber-700">
                        {formatINR(ord.totalAmount)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-stone-600">
                      <span>
                        {ord.tableNumber ? `Table ${ord.tableNumber}` : 'TAKEAWAY'} ·{' '}
                        {ord.customerName || 'Walk-in'}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-stone-700">
                        {ord.status}
                      </span>
                    </div>
                    {ord.latestPayment?.status === 'FAILED' && (
                      <div className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5" /> Last attempt failed — safe retry ready
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7">
          {!selectedOrder ? (
            <div className="py-16 text-center text-sm text-stone-400">
              Select an active order on the left to compute GST and settle payment.
            </div>
          ) : (
            <form onSubmit={handleSettlePayment} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div>
                  <h3 className="text-lg font-extrabold text-stone-900">
                    Checkout — <span className="font-mono">{selectedOrder.orderNumber}</span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    {selectedOrder.tableNumber
                      ? `Table ${selectedOrder.tableNumber} (${selectedOrder.section})`
                      : 'Takeaway Order'}{' '}
                    · Idempotency Key:{' '}
                    <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px]">
                      {activeIdempotencyKey}
                    </code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openInvoiceForOrder(selectedOrder.orderId)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-bold hover:bg-stone-50"
                >
                  <Receipt className="h-3.5 w-3.5" /> Preview Bill
                </button>
              </div>

              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl bg-stone-50 p-3 text-xs">
                {selectedOrder.items
                  .filter((i) => i.itemStatus !== 'CANCELLED')
                  .map((item) => (
                    <div key={item.orderItemId} className="flex justify-between">
                      <span>
                        <strong>{item.quantity}x</strong> {item.itemName}
                      </span>
                      <span className="font-mono font-semibold">
                        {formatINR(item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  ))}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-600">Discount Mode</label>
                  <select
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value)}
                  >
                    <option value="PERCENT">Percentage (%)</option>
                    <option value="FLAT">Flat Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-600">
                    Discount Value
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-mono"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </div>
                {selectedOrder.tableId && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Release Table As
                    </label>
                    <select
                      className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold"
                      value={releaseTableStatus}
                      onChange={(e) => setReleaseTableStatus(e.target.value)}
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="CLEANING">CLEANING</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-600">
                  Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'UPI', label: 'UPI / QR', icon: Smartphone },
                    { id: 'CARD', label: 'Card POS', icon: CreditCard },
                    { id: 'CASH', label: 'Cash', icon: Wallet },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMode(m.id)}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                          paymentMode === m.id
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        <Icon className="h-4 w-4" /> {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-stone-700">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  Sandbox Payment Gateway Simulation:
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSimulateFailure(false)}
                    className={`rounded-lg px-3 py-1 font-bold ${
                      !simulateFailure ? 'bg-emerald-600 text-white' : 'bg-white text-stone-600'
                    }`}
                  >
                    Simulate Success
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulateFailure(true)}
                    className={`rounded-lg px-3 py-1 font-bold ${
                      simulateFailure ? 'bg-rose-600 text-white' : 'bg-white text-stone-600'
                    }`}
                  >
                    Simulate Gateway Failure
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 rounded-2xl bg-stone-900 p-4 text-xs text-stone-200">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(selectedOrder.subtotal)}</span>
                </div>
                {discountAmountPreview > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount</span>
                    <span className="font-mono">-{formatINR(discountAmountPreview)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>CGST (2.5%)</span>
                  <span className="font-mono">{formatINR(cgstPreview)}</span>
                </div>
                <div className="flex justify-between">
                  <span>SGST (2.5%)</span>
                  <span className="font-mono">{formatINR(sgstPreview)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-stone-700 pt-2 text-base font-extrabold text-white">
                  <span>Payable Total</span>
                  <span className="font-mono text-amber-400">{formatINR(grandTotalPreview)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={processing}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold text-white shadow-lg transition disabled:opacity-50 ${
                  simulateFailure
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {processing
                  ? 'Processing Gateway...'
                  : simulateFailure
                  ? `Test Gateway Failure (${formatINR(grandTotalPreview)})`
                  : `Settle ${formatINR(grandTotalPreview)} & Generate Invoice`}
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-base font-bold text-stone-900">
          Recent Settlements &amp; Invoices ({payments.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="py-2.5 pr-4">Invoice #</th>
                <th className="py-2.5 pr-4">Order</th>
                <th className="py-2.5 pr-4">Mode</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Amount</th>
                <th className="py-2.5 pr-4">Gateway Ref</th>
                <th className="py-2.5">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {payments.map((p) => (
                <tr key={p.paymentId}>
                  <td className="py-2.5 pr-4 font-mono text-xs font-bold">
                    {p.invoiceNumber || '—'}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs">{p.orderNumber}</td>
                  <td className="py-2.5 pr-4 text-xs font-bold">{p.mode}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        p.status === 'SUCCESS'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-bold">{formatINR(p.amount)}</td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-stone-500">{p.gatewayRef}</td>
                  <td className="py-2.5">
                    {p.status === 'SUCCESS' && (
                      <button
                        onClick={() => openInvoiceForOrder(p.orderId)}
                        className="rounded-lg bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-stone-800"
                      >
                        80mm Print
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ThermalInvoiceModal bill={invoiceBill} onClose={() => setInvoiceBill(null)} />
    </div>
  );
}
