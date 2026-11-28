import { motion } from 'framer-motion';
import { Printer, X, ShieldCheck, Building2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMoney } from '../utils/billing';

export function InvoicePaper({ booking, invoiceConfigOverride }) {
  const { settings } = useApp();
  if (!booking) return null;

  const inv = invoiceConfigOverride || settings.invoiceConfig || {};
  const balanceDue = Math.max(0, (booking.totalAmount || 0) - (booking.paidAmount || 0));
  const accent = inv.invoiceAccentColor || settings.theme?.primaryColor || '#1e3a8a';
  const watermarkOpacity = Math.min(0.35, Math.max(0.03, Number(inv.watermarkOpacity ?? 8) / 100));

  return (
    <div className="relative bg-white p-4 sm:p-8 lg:p-10 text-slate-800 space-y-5 sm:space-y-6 overflow-hidden">
      {/* Custom Centered Watermark Layer (unclipped, consistent across full sheet) */}
      {inv.watermarkEnabled && (inv.watermarkImageUrl || inv.watermarkText) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-8 select-none overflow-hidden"
          style={{ opacity: watermarkOpacity }}
        >
          {inv.watermarkImageUrl ? (
            <img
              src={inv.watermarkImageUrl}
              alt=""
              className="max-w-[55%] max-h-[240px] object-contain -rotate-12 mix-blend-multiply"
            />
          ) : (
            <span
              className="font-display font-bold uppercase text-center leading-tight tracking-[0.14em] text-2xl sm:text-4xl md:text-5xl -rotate-18 max-w-[90%] break-words mix-blend-multiply"
              style={{ color: accent }}
            >
              {inv.watermarkText}
            </span>
          )}
        </div>
      )}

      {/* Header Row with Optional Custom Logo */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            {inv.showLogo !== false &&
              (inv.logoUrl ? (
                <img
                  src={inv.logoUrl}
                  alt={inv.legalName || settings.hotelName}
                  className="h-12 max-w-[140px] object-contain rounded-xl border border-slate-100 bg-white p-1"
                />
              ) : (
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ background: accent }}
                >
                  <Building2 className="w-5 h-5" />
                </div>
              ))}
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {inv.legalName || settings.hotelName}
              </h2>
              <p className="text-xs text-slate-500">
                {settings.hotelName} • {settings.tagline}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">
            {inv.billingAddress || settings.contact.address}
          </p>
          <div className="flex flex-wrap gap-3 mt-1.5 text-xs font-mono-num text-slate-700">
            {inv.taxId && (
              <span className="font-semibold">
                {inv.taxLabel || 'GST'}IN: {inv.taxId}
              </span>
            )}
            {inv.sacCode && <span className="text-slate-500">SAC/HSN: {inv.sacCode}</span>}
          </div>
        </div>

        <div className="sm:text-right space-y-1">
          <div className="flex sm:justify-end items-center gap-2">
            <span
              className="inline-block px-3 py-1 rounded-full text-xs font-semibold text-white"
              style={{ background: accent }}
            >
              TAX INVOICE
            </span>
            {inv.showPaidStamp && booking.paymentStatus === 'PAID' && (
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border-2 border-emerald-600 text-emerald-700 uppercase">
                PAID
              </span>
            )}
          </div>
          <p className="text-sm font-mono-num font-bold text-slate-900 mt-1">{booking.invoiceNumber}</p>
          <p className="text-xs text-slate-500">Booking Ref: {booking.id}</p>
          <p className="text-xs text-slate-500">Issued: {booking.createdAt}</p>
        </div>
      </div>

      {/* Billed To & Stay Summary */}
      <div className="relative z-10 grid sm:grid-cols-2 gap-4 bg-slate-50/75 rounded-2xl p-4 text-xs border border-slate-200/70">
        <div className="space-y-1">
          <p className="uppercase tracking-wider text-slate-400 font-semibold">Billed To</p>
          <p className="text-sm font-semibold text-slate-900">{booking.guestName}</p>
          <p className="text-slate-600">{booking.guestEmail}</p>
          <p className="text-slate-600">{booking.guestPhone}</p>
        </div>
        <div className="space-y-1 sm:text-right">
          <p className="uppercase tracking-wider text-slate-400 font-semibold">Stay Details</p>
          <p className="text-sm font-semibold text-slate-900">
            {booking.roomName} {booking.assignedRoomNumber ? `(Room #${booking.assignedRoomNumber})` : ''}
          </p>
          <p className="text-slate-600">
            Check-in: <span className="font-medium text-slate-800">{booking.checkIn}</span> • Check-out:{' '}
            <span className="font-medium text-slate-800">{booking.checkOut}</span>
          </p>
          <p className="text-slate-600">
            {booking.nights} Nights • {booking.adults} Adults
            {booking.children ? `, ${booking.children} Children` : ''}
          </p>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="relative z-10 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2.5 font-semibold">Description</th>
              {inv.sacCode && <th className="py-2.5 font-semibold text-center">SAC</th>}
              <th className="py-2.5 font-semibold text-center">Qty</th>
              <th className="py-2.5 font-semibold text-right">Rate</th>
              <th className="py-2.5 font-semibold text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {booking.lineItems?.map((item) => (
              <tr key={item.id}>
                <td className="py-3 pr-4 text-slate-700 font-medium">{item.label}</td>
                {inv.sacCode && (
                  <td className="py-3 text-center font-mono-num text-xs text-slate-400">
                    {item.type === 'ROOM' ? inv.sacCode : '—'}
                  </td>
                )}
                <td className="py-3 text-center font-mono-num text-slate-600">{item.qty}</td>
                <td className="py-3 text-right font-mono-num text-slate-600">
                  {formatMoney(item.unitPrice, settings)}
                </td>
                <td
                  className={`py-3 text-right font-mono-num font-semibold ${
                    item.total < 0 ? 'text-emerald-600' : 'text-slate-900'
                  }`}
                >
                  {formatMoney(item.total, settings)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals & Terms */}
      <div className="relative z-10 flex flex-col sm:flex-row justify-between gap-6 border-t border-slate-200 pt-5">
        <div className="text-xs text-slate-500 space-y-2 max-w-sm">
          <p className="font-semibold text-slate-700">Payment Mode: {booking.paymentMethod}</p>
          {inv.bankDetails && <p className="font-mono-num text-[11px] text-slate-600">{inv.bankDetails}</p>}
          <p>{inv.footerNote}</p>
        </div>

        <div className="w-full sm:w-64 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Invoice Total</span>
            <span className="font-mono-num font-bold text-slate-900">{formatMoney(booking.totalAmount, settings)}</span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Amount Paid</span>
            <span className="font-mono-num font-semibold">{formatMoney(booking.paidAmount, settings)}</span>
          </div>
          {booking.status === 'CANCELLED' && (
            <>
              <div className="flex justify-between text-rose-600">
                <span>Cancellation Fee</span>
                <span className="font-mono-num font-semibold">
                  {formatMoney(booking.cancellationFee || 0, settings)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-emerald-700">
                <span>Net Refund</span>
                <span className="font-mono-num">{formatMoney(booking.refundAmount || 0, settings)}</span>
              </div>
            </>
          )}
          {booking.status !== 'CANCELLED' && (
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Balance Due</span>
              <span className="font-mono-num">{formatMoney(balanceDue, settings)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Uploaded Signature / Stamp + Signatory */}
      <div className="relative z-10 flex justify-end pt-4">
        <div className="text-right space-y-1">
          {inv.signatureImageUrl && (
            <img
              src={inv.signatureImageUrl}
              alt="Authorized Signature"
              className="h-14 max-w-[160px] object-contain ml-auto"
            />
          )}
          <p className="font-display italic text-base font-semibold text-slate-800">{inv.signatureName}</p>
          <p className="text-[11px] uppercase tracking-wider text-slate-400">
            {inv.signatureTitle || 'Authorized Signatory'}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function InvoiceModal({ booking, onClose, invoiceConfigOverride }) {
  if (!booking) return null;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto no-scrollbar"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 my-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2 text-slate-700 font-semibold text-xs sm:text-sm min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">Official Tax Invoice — {booking.invoiceNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold brand-btn cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-slate-200/70 text-slate-500 cursor-pointer"
              aria-label="Close invoice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <InvoicePaper booking={booking} invoiceConfigOverride={invoiceConfigOverride} />
      </motion.div>
    </div>
  );
}
