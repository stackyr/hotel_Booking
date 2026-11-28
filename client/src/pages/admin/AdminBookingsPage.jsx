import { useMemo, useState } from 'react';
import { Plus, FileText, Search, Receipt, Trash2, CheckCircle2, Loader2 } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/billing';
import InvoiceModal from '../../components/InvoiceModal';
import LiveRefreshControls from '../../components/LiveRefreshControls';
import PendingOverlay from '../../components/PendingOverlay';

export default function AdminBookingsPage() {
  const {
    bookings,
    rooms,
    addons,
    settings,
    updateBooking,
    createBooking,
    addBookingLineItem,
    removeBookingLineItem,
    isActionPending,
    notify,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [folioBookingId, setFolioBookingId] = useState(null);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [creatingWalkIn, setCreatingWalkIn] = useState(false);

  const [customCharge, setCustomCharge] = useState({ label: '', amount: 500, isDiscount: false });
  const [walkIn, setWalkIn] = useState(() => ({
    roomCategoryId: rooms[0]?.id || '',
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    checkIn: new Date().toISOString().split('T')[0],
    checkOut: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    paidNow: 0,
  }));

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        b.id.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestEmail.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [bookings, search, statusFilter]);

  const activeFolioBooking = bookings.find((b) => b.id === folioBookingId);

  const handleAddFolioCharge = (e) => {
    e.preventDefault();
    if (!activeFolioBooking || !customCharge.label.trim()) return;
    const raw = Math.abs(Number(customCharge.amount || 0));
    const val = customCharge.isDiscount ? -raw : raw;
    addBookingLineItem(activeFolioBooking.id, {
      label: customCharge.label.trim(),
      qty: 1,
      unitPrice: val,
      total: val,
      type: customCharge.isDiscount ? 'DISCOUNT' : 'ADDON',
    });
    setCustomCharge({ label: '', amount: 500, isDiscount: false });
  };

  const handleQuickCatalogAdd = (addon) => {
    if (!activeFolioBooking) return;
    addBookingLineItem(activeFolioBooking.id, {
      label: addon.name,
      qty: 1,
      unitPrice: addon.price,
      total: addon.price,
      type: 'ADDON',
    });
  };

  const handleWalkInSubmit = async (e) => {
    e.preventDefault();
    if (creatingWalkIn) return;
    setCreatingWalkIn(true);
    try {
      const res = await createBooking({
        ...walkIn,
        paidNow: Number(walkIn.paidNow || 0),
        source: 'WALK_IN',
      });
      if (!res.ok) {
        notify(res.error, 'error');
        return;
      }
      setShowWalkIn(false);
      setWalkIn({ ...walkIn, guestName: '', guestEmail: '', guestPhone: '', paidNow: 0 });
    } finally {
      setCreatingWalkIn(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Front Desk &amp; Folio</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Bookings Management</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LiveRefreshControls intervalMs={15000} />
          <button
            type="button"
            onClick={() => setShowWalkIn(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold brand-btn cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Walk-In Booking
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-panel rounded-3xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Booking ID, Guest name, or Email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white/90 border border-slate-200 text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked-In</option>
          <option value="CHECKED_OUT">Checked-Out</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {filtered.map((b) => {
          const roomCat = rooms.find((r) => r.id === b.roomCategoryId);
          const busy = isActionPending(`booking:${b.id}`);
          return (
            <div key={b.id} className="relative overflow-hidden glass-panel rounded-3xl p-5 space-y-4">
              <PendingOverlay active={busy} label="Updating booking status..." />
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-slate-800">{b.id}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-900 text-white">
                      {b.status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-800">
                      {b.source}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900">{b.guestName}</h3>
                  <p className="text-xs text-slate-600">
                    {b.roomName} • {b.checkIn} → {b.checkOut} ({b.nights}n) • {b.guestPhone}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
                  <FeatureGate flag="enableMultiRoomAssignment">
                    <select
                      disabled={busy}
                      value={b.assignedRoomNumber || ''}
                      onChange={(e) => updateBooking(b.id, { assignedRoomNumber: e.target.value })}
                      className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold disabled:opacity-60"
                    >
                      <option value="">Assign Room #</option>
                      {roomCat?.physicalRooms.map((pr) => (
                        <option key={pr.id} value={pr.number}>
                          Room #{pr.number} ({pr.status})
                        </option>
                      ))}
                    </select>
                  </FeatureGate>

                  <select
                    disabled={busy}
                    value={b.status}
                    onChange={(e) => updateBooking(b.id, { status: e.target.value })}
                    className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold disabled:opacity-60"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="CHECKED_IN">CHECKED_IN</option>
                    <option value="CHECKED_OUT">CHECKED_OUT</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>

                  <div className="text-right px-2">
                    <p className="font-mono-num text-base font-bold text-slate-900">
                      {formatMoney(b.totalAmount, settings)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Paid: {formatMoney(b.paidAmount, settings)} ({b.paymentStatus})
                    </p>
                    {b.status === 'CANCELLED' && (
                      <p className="text-[11px] font-medium text-rose-700 mt-0.5">
                        Cancel Fee: {formatMoney(b.cancellationFee || 0, settings)} • Refund: {formatMoney(b.refundAmount || 0, settings)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70">
                <div className="flex flex-wrap gap-2">
                  <FeatureGate flag="enableAddonsAndServices">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setFolioBookingId(b.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Edit Bill / Add Charges
                    </button>
                  </FeatureGate>

                  {b.paymentStatus !== 'PAID' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        updateBooking(b.id, { paidAmount: b.totalAmount, paymentStatus: 'PAID' })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 cursor-pointer disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      {busy ? 'Updating...' : 'Mark Fully Paid'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setInvoiceBooking(b)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-slate-900 text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" /> View Tax Invoice
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Folio / Custom Bill Line Items Modal */}
      {activeFolioBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <div className="relative overflow-hidden bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar">
            <PendingOverlay active={isActionPending(`folio:${activeFolioBooking.id}`)} label="Updating guest folio..." />
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Guest Folio — {activeFolioBooking.guestName}
                </h3>
                <p className="text-xs text-slate-500">{activeFolioBooking.invoiceNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setFolioBookingId(null)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-2">
              {activeFolioBooking.lineItems.map((li) => (
                <div
                  key={li.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 text-xs"
                >
                  <span className="font-medium text-slate-800">{li.label}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num font-bold text-slate-900">
                      {formatMoney(li.total, settings)}
                    </span>
                    {li.type !== 'ROOM' && (
                      <button
                        type="button"
                        onClick={() => removeBookingLineItem(activeFolioBooking.id, li.id)}
                        className="text-rose-500 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Quick Add From Hotel Catalog</p>
              <div className="flex flex-wrap gap-2">
                {addons.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleQuickCatalogAdd(a)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-900 hover:bg-blue-100 cursor-pointer"
                  >
                    + {a.name} ({formatMoney(a.price, settings)})
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddFolioCharge} className="grid sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
              <input
                required
                value={customCharge.label}
                onChange={(e) => setCustomCharge({ ...customCharge, label: e.target.value })}
                placeholder="Custom item (e.g. Laundry)"
                className="sm:col-span-2 px-3 py-2.5 rounded-2xl border border-slate-200 text-xs"
              />
              <input
                type="number"
                required
                value={customCharge.amount}
                onChange={(e) => setCustomCharge({ ...customCharge, amount: e.target.value })}
                className="px-3 py-2.5 rounded-2xl border border-slate-200 text-xs font-mono-num"
              />
              <button type="submit" className="px-4 py-2.5 rounded-2xl text-xs font-semibold brand-btn cursor-pointer">
                Add to Bill
              </button>
              <label className="sm:col-span-4 flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={customCharge.isDiscount}
                  onChange={(e) => setCustomCharge({ ...customCharge, isDiscount: e.target.checked })}
                />
                Apply as Discount / Credit Note (deduct from total)
              </label>
            </form>
          </div>
        </div>
      )}

      {/* Walk-In Modal */}
      {showWalkIn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <form onSubmit={handleWalkInSubmit} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-slate-900">Walk-In / Desk Reservation</h3>
            <select
              value={walkIn.roomCategoryId}
              onChange={(e) => setWalkIn({ ...walkIn, roomCategoryId: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs font-semibold"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({formatMoney(r.basePrice, settings)}/night)
                </option>
              ))}
            </select>
            <input
              required
              value={walkIn.guestName}
              onChange={(e) => setWalkIn({ ...walkIn, guestName: e.target.value })}
              placeholder="Guest Full Name"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs"
            />
            <input
              required
              value={walkIn.guestPhone}
              onChange={(e) => setWalkIn({ ...walkIn, guestPhone: e.target.value })}
              placeholder="Phone Number"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="date"
                value={walkIn.checkIn}
                onChange={(e) => setWalkIn({ ...walkIn, checkIn: e.target.value })}
                className="px-3 py-2 rounded-2xl border border-slate-200 text-xs"
              />
              <input
                type="date"
                value={walkIn.checkOut}
                onChange={(e) => setWalkIn({ ...walkIn, checkOut: e.target.value })}
                className="px-3 py-2 rounded-2xl border border-slate-200 text-xs"
              />
            </div>
            <input
              type="number"
              value={walkIn.paidNow}
              onChange={(e) => setWalkIn({ ...walkIn, paidNow: e.target.value })}
              placeholder="Advance Paid at Desk"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWalkIn(false)}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingWalkIn}
                className="px-5 py-2 rounded-full text-xs font-semibold brand-btn inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-65"
              >
                {creatingWalkIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {creatingWalkIn ? 'Checking In...' : 'Check-In Guest'}
              </button>
            </div>
          </form>
        </div>
      )}

      {invoiceBooking && <InvoiceModal booking={invoiceBooking} onClose={() => setInvoiceBooking(null)} />}
    </div>
  );
}
