import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Star, XCircle, CalendarCheck, Loader2 } from 'lucide-react';
import { FeatureGate, useApp } from '../../context/AppContext';
import { formatMoney } from '../../utils/billing';
import InvoiceModal from '../../components/InvoiceModal';
import PendingOverlay from '../../components/PendingOverlay';

export default function GuestPortalPage() {
  const { currentUser, bookings, settings, cancelMyBooking, addReview, isActionPending } = useApp();
  const [selectedInvoice, setSelectedInvoice] = useState(null);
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
            return (
              <div key={b.id} className="relative overflow-hidden glass-panel rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <PendingOverlay active={busy} label="Cancelling booking..." />
                <div className="space-y-1.5">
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
                      onClick={() => cancelMyBooking(b.id)}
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
