import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Star, XCircle, CalendarCheck, Loader2, ShieldAlert, X, Info } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { calculateCancellationOutcome, formatMoney } from '../../utils/billing';
import InvoiceModal from '../../components/InvoiceModal';
import PendingOverlay from '../../components/PendingOverlay';

export default function GuestPortalPage() {
  const { currentUser, bookings, settings, featureFlags, cancelMyBooking, addReview, isActionPending } = useApp();
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="glass-panel rounded-3xl p-8 space-y-4">
          <CalendarCheck className="w-10 h-10 mx-auto text-slate-400" />
          <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to view your stays</h1>
          <p className="text-sm text-slate-600">Access upcoming bookings, download GST invoices, or manage cancellations.</p>
          <Link to="/login" className="inline-block px-6 py-3 rounded-full text-xs font-semibold brand-btn">
            Sign In / Preview Account
          </Link>
        </div>
      </div>
    );
  }

  const myBookings =
    currentUser.role === 'GUEST'
      ? bookings.filter(
          (b) =>
            b.guestId === currentUser.id ||
            b.guestEmail.toLowerCase() === currentUser.email.toLowerCase()
        )
      : bookings;

  const submitReview = (e) => {
    e.preventDefault();
    addReview({
      guestName: currentUser.name,
      roomName: reviewTarget.roomName,
      rating,
      comment,
    });
    setReviewTarget(null);
    setComment('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="accent-pill text-xs font-semibold px-3 py-1 rounded-full">Guest Portal</span>
          <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">My Bookings &amp; Invoices</h1>
          <p className="text-sm text-slate-600">Signed in as {currentUser.name} ({currentUser.email})</p>
        </div>
        <Link to="/rooms" className="px-5 py-2.5 rounded-full text-xs font-semibold brand-btn">
          Book Another Stay
        </Link>
      </div>

      <div className="space-y-4">
        {myBookings.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-3">
            <p className="font-display text-xl font-bold text-slate-900">No reservations found</p>
            <p className="text-xs text-slate-500">Explore our suites to make your first direct reservation.</p>
          </div>
        ) : (
          myBookings.map((b) => {
            const busy = isActionPending(`booking:${b.id}`);
            const outcome = calculateCancellationOutcome({
              booking: b,
              settings,
              featureFlags,
            });
            return (
              <div key={b.id} className="relative overflow-hidden glass-panel rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <PendingOverlay active={busy} label="Cancelling booking..." />
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-slate-500">{b.id}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : b.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.assignedRoomNumber && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800">
                        Room #{b.assignedRoomNumber}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">{b.roomName}</h2>
                  <p className="text-xs text-slate-600">
                    {b.checkIn} → {b.checkOut} ({b.nights} nights) • {b.mealPlanName}
                  </p>
                  {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                    <p
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium mt-1 ${
                        outcome.isWithinFreeWindow
                          ? 'bg-emerald-50 text-emerald-700'
                          : outcome.canCancel
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {!outcome.featureEnabled
                          ? 'Free cancellation eligible anytime'
                          : outcome.isWithinFreeWindow
                            ? `Free cancellation until ${outcome.cutoffDate}`
                            : outcome.canCancel
                              ? `Cutoff (${outcome.cutoffDate}) passed • ${formatMoney(outcome.cancellationFee, settings)} fee applies`
                              : `Cancellation closed after ${outcome.cutoffDate}`}
                      </span>
                    </p>
                  )}
                  {b.status === 'CANCELLED' && (
                    <p className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-xl bg-rose-50 text-rose-800 text-[11px] font-medium mt-1">
                      <span>Cancellation Fee: {formatMoney(b.cancellationFee || 0, settings)}</span>
                      <span>•</span>
                      <span>Refund: {formatMoney(b.refundAmount || 0, settings)}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="sm:text-right">
                    <p className="font-mono-num text-lg font-bold text-slate-900">
                      {formatMoney(b.totalAmount, settings)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Paid: {formatMoney(b.paidAmount, settings)} ({b.paymentStatus})
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(b)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-slate-900 text-white cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      PDF Invoice
                    </button>

                    {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setCancelTarget(b)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-60"
                      >
                        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                        {busy ? 'Cancelling...' : 'Cancel'}
                      </button>
                    )}

                    <FeatureGate flag="enableGuestReviews">
                      {b.status === 'CHECKED_OUT' && (
                        <button
                          type="button"
                          onClick={() => setReviewTarget(b)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Write Review
                        </button>
                      )}
                    </FeatureGate>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedInvoice && <InvoiceModal booking={selectedInvoice} onClose={() => setSelectedInvoice(null)} />}

      {cancelTarget && (() => {
        const preview = calculateCancellationOutcome({
          booking: cancelTarget,
          settings,
          featureFlags,
        });
        const cancelling = isActionPending(`booking:${cancelTarget.id}`);
        return (
          <div
            data-lenis-prevent
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4 overflow-y-auto no-scrollbar"
          >
            <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full space-y-4 shadow-2xl border border-slate-200 my-auto">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    preview.canCancel ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                      Cancel Reservation
                    </h3>
                    <p className="text-xs text-slate-500 font-mono-num">
                      {cancelTarget.id} • {cancelTarget.roomName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Check-in Date</span>
                  <span className="font-mono-num font-semibold text-slate-900">{cancelTarget.checkIn}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Free Cancellation Until</span>
                  <span className="font-mono-num font-semibold text-slate-900">{preview.cutoffDate}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Amount Paid</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatMoney(cancelTarget.paidAmount || 0, settings)}
                  </span>
                </div>
                {preview.canCancel && (
                  <>
                    <div className="flex justify-between text-rose-700 pt-1 border-t border-slate-200/70">
                      <span>Cancellation Charge</span>
                      <span className="font-mono-num font-bold">
                        {formatMoney(preview.cancellationFee, settings)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold text-sm">
                      <span>Estimated Refund</span>
                      <span className="font-mono-num">
                        {formatMoney(preview.refundAmount, settings)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <p className={`text-xs rounded-2xl p-3 font-medium ${
                !preview.canCancel
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : preview.cancellationFee > 0
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}>
                {preview.reason}
              </p>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                  className="px-4 py-2.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Keep Stay
                </button>
                {preview.canCancel && (
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={async () => {
                      const ok = await cancelMyBooking(cancelTarget.id);
                      if (ok) setCancelTarget(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-60"
                  >
                    {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
          <form onSubmit={submitReview} className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-slate-900">
              Review Your Stay — {reviewTarget.roomName}
            </h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-2 rounded-xl bg-slate-50 cursor-pointer"
                >
                  <Star className={`w-5 h-5 ${n <= rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with our rooms, dining, and hospitality..."
              className="w-full p-3.5 rounded-2xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-full text-xs font-semibold brand-btn cursor-pointer">
                Publish Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
