import { Printer, X } from 'lucide-react';
import { formatINR } from '../api';

export function ThermalInvoiceModal({ bill, onClose }) {
  if (!bill) return null;
  const { restaurant, order, payments } = bill;
  const successPayment = payments?.find((p) => p.status === 'SUCCESS') || order.latestPayment;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-md rounded-3xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="text-base font-bold text-white">
            80mm Thermal Tax Invoice
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
            >
              <Printer className="h-3.5 w-3.5" /> Print 80mm Receipt
            </button>
            <button
              onClick={onClose}
              className="rounded-xl border border-white/10 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="thermal-receipt mx-auto rounded-xl border border-dashed border-zinc-400 bg-stone-50 p-4 font-mono text-xs text-zinc-900">
          <div className="text-center">
            <div className="text-sm font-bold uppercase tracking-wide">
              {restaurant?.name || 'The Grand Gourmet Restaurant'}
            </div>
            <div className="text-[11px] text-zinc-600">
              {restaurant?.address || '42 Connaught Place, New Delhi'}
            </div>
            <div className="text-[11px] font-semibold">
              GSTIN: {restaurant?.gstin || '07AABCG8421K1Z5'}
            </div>
            <div className="text-[11px] text-zinc-600">
              Tel: {restaurant?.phone || '+91-11-4000-8899'}
            </div>
          </div>

          <div className="my-2.5 border-t border-dashed border-zinc-400" />

          <div className="space-y-0.5 text-[11px]">
            <div className="flex justify-between">
              <span>Order:</span>
              <span className="font-bold">{order.orderNumber}</span>
            </div>
            {successPayment?.invoiceNumber && (
              <div className="flex justify-between">
                <span>Invoice:</span>
                <span className="font-bold">{successPayment.invoiceNumber}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Date:</span>
              <span>{new Date(order.orderDatetime).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span>Type:</span>
              <span>
                {order.orderType} {order.tableNumber ? `(${order.tableNumber})` : ''}
              </span>
            </div>
            {order.customerName && (
              <div className="flex justify-between">
                <span>Guest:</span>
                <span>{order.customerName}</span>
              </div>
            )}
          </div>

          <div className="my-2.5 border-t border-dashed border-zinc-400" />

          <div className="mb-1 flex justify-between text-[11px] font-bold">
            <span>ITEM</span>
            <span>AMT</span>
          </div>
          <div className="space-y-1.5">
            {order.items
              .filter((i) => i.itemStatus !== 'CANCELLED')
              .map((item) => (
                <div key={item.orderItemId} className="flex justify-between gap-2 text-[11px]">
                  <span className="flex-1">
                    {item.quantity} x {item.itemName}
                    <span className="block text-[10px] text-zinc-500">
                      @ {formatINR(item.unitPrice)}
                    </span>
                  </span>
                  <span className="font-semibold">
                    {formatINR(item.quantity * item.unitPrice)}
                  </span>
                </div>
              ))}
          </div>

          <div className="my-2.5 border-t border-dashed border-zinc-400" />

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            {Number(order.discountAmount) > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatINR(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>CGST (2.5%)</span>
              <span>{formatINR(order.cgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>SGST (2.5%)</span>
              <span>{formatINR(order.sgstAmount)}</span>
            </div>
            <div className="mt-1.5 flex justify-between border-t border-zinc-400 pt-1.5 text-sm font-bold">
              <span>GRAND TOTAL</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          <div className="my-2.5 border-t border-dashed border-zinc-400" />

          <div className="space-y-0.5 text-[11px]">
            <div className="flex justify-between">
              <span>Payment Status:</span>
              <span className="font-bold">
                {successPayment?.status === 'SUCCESS'
                  ? `PAID (${successPayment.mode})`
                  : 'UNPAID'}
              </span>
            </div>
            {successPayment?.gatewayRef && (
              <div className="flex justify-between">
                <span>Ref:</span>
                <span>{successPayment.gatewayRef}</span>
              </div>
            )}
          </div>

          <div className="mt-3 text-center text-[10px] text-zinc-500">
            Thank you for dining at The Grand Gourmet!
            <br />
            *** Computer Generated Tax Invoice ***
          </div>
        </div>
      </div>
    </div>
  );
}
